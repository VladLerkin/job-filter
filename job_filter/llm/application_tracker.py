"""Интеграция со скиллом @job-application-tracker для синхронизации статусов откликов (Applied)."""
import json
import logging
import re
from typing import Any
from urllib.parse import quote

from job_filter import config
from job_filter.llm.agy_client import LLMError, extract_json_object, run_agy
from job_filter.utils.dedup import is_generic_company, normalize_company
from job_filter.utils.urls import normalize_company_key

logger = logging.getLogger(__name__)

VALID_APPLICATION_STAGES = (
    "applied",
    "confirmed",
    "ai_interview",
    "hr_interview",
    "interview",
    "test_task",
    "tech_interview",
    "final_interview",
    "offer",
    "no_response",
    "rejected_by_company",
)

ACTIVE_INTERVIEW_STAGES = frozenset({
    "ai_interview",
    "hr_interview",
    "interview",
    "test_task",
    "tech_interview",
    "final_interview",
})

STAGE_PRIORITY = {
    "no_response": -1,
    "applied": 0,
    "confirmed": 1,
    "rejected_by_company": 2,
    "ai_interview": 3,
    "hr_interview": 4,
    "interview": 4,
    "test_task": 5,
    "tech_interview": 6,
    "final_interview": 7,
    "offer": 8,
}

TRACKER_OUTPUT_EXAMPLE = """{
  "summary": "Краткая сводка на русском: сколько компаний прислали подтверждение, позвали на AI/HR/тех-интервью, тестовое, оффер или отказали",
  "updates": [
    {
      "job_id": "li-4484586474",
      "company": "Teradata",
      "title": "Staff AI Engineer",
      "stage": "confirmed",
      "reason": "Получено автоматическое подтверждение отклика"
    },
    {
      "job_id": "hf-1345167",
      "company": "ITHAKA",
      "title": "Principal Software Engineer (Backend)",
      "stage": "rejected_by_company",
      "reason": "Отказ после скрининга резюме: выбрали кандидатов с более близким опытом"
    },
    {
      "job_id": "li-4472955260",
      "company": "Glia",
      "title": "Senior Software Engineer - Conversational AI",
      "stage": "ai_interview",
      "reason": "Приглашение пройти асинхронное AI-интервью на платформе Ribbon/HireVue",
      "email_url": "https://mail.google.com/mail/u/0/#all/195a3b2c1d4e5f6a",
      "thread_id": "195a3b2c1d4e5f6a",
      "email_subject": "Next step: AI Interview at Glia"
    }
  ]
}"""


def build_gmail_direct_url(
    thread_id: str | None = None,
    message_id: str | None = None,
    *,
    authuser: str | None = None,
) -> str | None:
    """Формирует точную прямую ссылку на конкретное письмо/цепочку в Gmail по thread_id или message_id."""
    raw = (thread_id or message_id or "").strip()
    if not raw:
        return None

    # Внутренние клиентские ID вида thread-a:r... / msg-a:r... не открываются по прямой ссылке Gmail web
    if re.match(r"^(?:thread|msg)-a:", raw, re.IGNORECASE):
        return None

    # Убираем хвост |msg-f:... и префикс thread-f: / msg-f:, конвертируя decimal X-GM-THRID в hex
    m_dec = _GMAIL_DECIMAL_ID_RE.search(raw)
    if m_dec:
        raw = format(int(m_dec.group(1)), "x")
    elif raw.isdigit() and 15 <= len(raw) <= 20:
        raw = format(int(raw), "x")

    # Берём только валидный идентификатор Gmail (hex/alphanumeric без пробелов и URL-мусора)
    if re.fullmatch(r"[A-Za-z0-9_-]{8,64}", raw):
        if authuser:
            return f"https://mail.google.com/mail/?authuser={quote(authuser)}#all/{raw}"
        return f"https://mail.google.com/mail/u/0/#all/{raw}"
    return None


def _is_placeholder_company(company: str | None) -> bool:
    """Возвращает True для обезличенных заглушек вроде Hirify Employer, Confidential, Unknown, Upwork Client."""
    return is_generic_company(normalize_company(company))


_GMAIL_DECIMAL_ID_RE = re.compile(r"(?:thread|msg)-f:(\d+)", re.IGNORECASE)
_GMAIL_CLIENT_ID_RE = re.compile(r"(?:thread|msg)-a:[^\s/#]+", re.IGNORECASE)
_GMAIL_AUTHUSER_RE = re.compile(r"[?&]authuser=([^&#]+)", re.IGNORECASE)
_GMAIL_HEX_URL_RE = re.compile(
    r"mail\.google\.com/mail/[^#]*#(?:all|inbox|sent|trash|spam|starred|search/[^/]+|label/[^/]+)/([0-9a-fA-F]{12,24})(?:[/?#]|$)",
    re.IGNORECASE,
)


def _extract_gmail_authuser(url: str | None) -> str | None:
    if not url:
        return None
    m = _GMAIL_AUTHUSER_RE.search(url)
    if not m:
        return None
    from urllib.parse import unquote
    return unquote(m.group(1)).strip() or None


def is_generic_gmail_search_url(url: str | None) -> bool:
    """Возвращает True для фолбэк-поиска Gmail (#search/"Company"), но False для точного #search/rfc822msgid:..."""
    u = (url or "").strip().lower()
    return "mail.google.com" in u and "#search/" in u and "rfc822msgid" not in u


def normalize_gmail_email_url(
    email_url: str | None,
    *,
    company: str | None = None,
    email_subject: str | None = None,
    title: str | None = None,
) -> str | None:
    """Нормализует ссылку на письмо в Gmail, исправляя нерабочие форматы thread-f:<dec> / thread-a:r..."""
    raw = (email_url or "").strip()
    if not raw:
        return None
    if "mail.google.com" not in raw.lower():
        return raw

    authuser = _extract_gmail_authuser(raw)

    # 1. thread-f:<decimal> или msg-f:<decimal> (в т.ч. с хвостом |msg-f:...) -> #all/<hex>
    m_dec = _GMAIL_DECIMAL_ID_RE.search(raw)
    if m_dec:
        hex_id = format(int(m_dec.group(1)), "x")
        if authuser:
            return f"https://mail.google.com/mail/?authuser={quote(authuser, safe='@')}#all/{hex_id}"
        return f"https://mail.google.com/mail/u/0/#all/{hex_id}"

    # 2. thread-a:r... / msg-a:r... — внутренний клиентский ID, Gmail web его не открывает -> fallback на поиск
    if _GMAIL_CLIENT_ID_RE.search(raw):
        return build_gmail_search_url(company, email_subject, title=title, authuser=authuser)

    return raw


def _extract_canonical_email_key(email_url: str | None) -> str | None:
    """Нормализует ссылку на письмо в канонический ключ (объединяет hex и decimal Gmail thread_id)."""
    raw = (email_url or "").strip()
    if not raw:
        return None
    m_dec = _GMAIL_DECIMAL_ID_RE.search(raw)
    if m_dec:
        return f"gmail:{format(int(m_dec.group(1)), 'x')}"
    m_hex = _GMAIL_HEX_URL_RE.search(raw)
    if m_hex:
        return f"gmail:{m_hex.group(1).lower()}"
    return f"url:{raw.lower()}"


def build_gmail_search_url(
    company: str | None,
    email_subject: str | None = None,
    *,
    title: str | None = None,
    authuser: str | None = None,
) -> str | None:
    """Формирует прямую ссылку на поиск письма в веб-интерфейсе Gmail по теме или названию компании и роли."""
    subj = (email_subject or "").strip()
    comp = (company or "").strip()
    clean_title = re.sub(r"\([^)]*\)", " ", title or "")
    clean_title = re.sub(r"\s+", " ", clean_title).strip()
    if subj:
        query = f'subject:"{subj}"'
    elif comp and not _is_placeholder_company(comp):
        if clean_title and len(clean_title) >= 4:
            query = f'"{comp}" "{clean_title}"'
        else:
            query = f'"{comp}"'
    else:
        return None
    if authuser:
        return f"https://mail.google.com/mail/?authuser={quote(authuser, safe='@')}#search/{quote(query)}"
    return f"https://mail.google.com/mail/u/0/#search/{quote(query)}"


def normalize_stage(raw_stage: str | None) -> str:
    """Приводит произвольное текстовое название этапа к одному из канонических значений."""
    s = (raw_stage or "").strip().lower()
    if s in VALID_APPLICATION_STAGES:
        return s
    if any(k in s for k in ("offer", "оффер", "предложени")):
        return "offer"
    if any(k in s for k in ("final", "executive", "bar raiser", "финал")):
        return "final_interview"
    if any(k in s for k in ("technical", "tech interview", "tech_interview", "system design", "live coding", "техническ", "техсобес", "тех интервью")):
        return "tech_interview"
    if any(k in s for k in ("test task", "test_task", "take-home", "take home", "coding challenge", "assessment", "hackerrank", "codility", "тестов")):
        return "test_task"
    if any(k in s for k in ("ai interview", "ai_interview", "ai assistant", "ai screen", "hirevue", "mercor", "micro1", "ribbon", "heymilo", "ии-интервью", "ии интервью", "аи интервью", "ai-интервью", "ai интервью", "видео-интервью", "видеоинтервью")):
        return "ai_interview"
    if any(k in s for k in ("hr", "recruiter", "intro call", "initial screen", "phone screen", "скрининг", "рекрутер")):
        return "hr_interview"
    if any(k in s for k in ("interview", "screen", "call", "invite", "интервью", "собеседован", "приглаш")):
        return "interview"
    if any(k in s for k in ("no response", "no_response", "ghost", "нет ответа")):
        return "no_response"
    if any(k in s for k in ("reject", "declin", "unfortunately", "not moving", "отказ", "отклон")):
        return "rejected_by_company"
    if any(k in s for k in ("confirm", "viewed", "received", "acknowledg", "thank you for applying", "подтвержд", "просмотр", "получен")):
        return "confirmed"
    return "applied"


def build_gemini_tracker_prompt(
    applied_jobs: list[dict],
    skill_name: str = "@job-application-tracker",
) -> str:
    """Формирует готовый промпт для @job-application-tracker только по активным откликам (без уже отклонённых компаниями)."""
    skill_tag = (skill_name or "@job-application-tracker").strip()
    if not skill_tag.startswith("@") and not skill_tag.startswith("/"):
        skill_tag = f"@{skill_tag}"

    companies_map: dict[str, list[str]] = {}
    rejected_companies: list[str] = []

    for j in applied_jobs:
        comp = (j.get("company") or "Unknown").strip()
        if not comp or _is_placeholder_company(comp):
            continue
        stage = (j.get("application_stage") or "applied").strip()
        if stage == "rejected_by_company":
            if comp not in rejected_companies:
                rejected_companies.append(comp)
            continue

        title = (j.get("title") or "").strip()
        companies_map.setdefault(comp, [])
        if title and title not in companies_map[comp]:
            companies_map[comp].append(title)

    # Убираем из списка уже отклонённых те компании, по которым есть другие ещё активные вакансии
    rejected_only = [c for c in rejected_companies if c not in companies_map]

    lines = []
    for idx, (comp, titles) in enumerate(companies_map.items(), start=1):
        titles_str = "; ".join(titles[:3])
        lines.append(f"{idx}. {comp}" + (f" ({titles_str})" if titles_str else ""))

    companies_block = "\n".join(lines) if lines else "(все отклики уже обработаны или список пуст)"
    skip_block = (
        f"\nНе включай в отчёт компании, по которым отказ уже занесён в базу: {', '.join(rejected_only)}.\n"
        if rejected_only
        else ""
    )

    return (
        f"{skill_tag} Проверь, пожалуйста, мои письма по откликам на вакансии и покажи подробную сводку:\n"
        f"1. Подтверждения получения отклика (confirmed).\n"
        f"2. Приглашения на AI-интервью / видео-скрининг (ai_interview), HR-скрининг (hr_interview), тестовое задание (test_task), техническое интервью (tech_interview), финал (final_interview) или оффер (offer).\n"
        f"3. Отказы компаний (rejected_by_company) с указанием причины.\n\n"
        f"Проверь статус по следующим активным откликам:\n"
        f"{companies_block}\n"
        f"{skip_block}\n"
        f"Для каждой найденной компании укажи: Название компании | Вакансия | Статус (confirmed / ai_interview / hr_interview / test_task / tech_interview / final_interview / offer / rejected_by_company) | Причина отказа или детали приглашения на русском языке.\n"
        f"ВАЖНО: Для каждого найденного письма (особенно приглашений на интервью, тестовое или AI-скрининг) обязательно укажи ТОЧНУЮ прямую ссылку на это письмо в Gmail вида https://mail.google.com/mail/u/0/#all/<thread_id> (или сам thread_id / message_id письма), а также прямую ссылку на Calendly / платформу интервью из текста письма, если она есть. Не подставляй вместо этого поисковую ссылку #search/..."
    )


def build_llm_sync_prompt(
    applied_jobs: list[dict],
    report_text: str | None = None,
    skill_name: str = "@job-application-tracker",
) -> str:
    """Строит промпт для LLM (`agy` CLI), чтобы получить JSON со статусами по списку активных Applied-вакансий."""
    active_jobs = [
        j for j in applied_jobs
        if (j.get("application_stage") or "applied") != "rejected_by_company"
    ]
    compact_jobs = [
        {
            "job_id": j.get("job_id"),
            "company": j.get("company"),
            "title": j.get("title"),
            "date_posted": j.get("date_posted"),
            "current_stage": j.get("application_stage") or "applied",
        }
        for j in active_jobs
    ]
    jobs_json = json.dumps(compact_jobs, ensure_ascii=False, indent=2)

    if report_text and report_text.strip():
        return (
            "Ты — ИИ-ассистент трекера откликов на вакансии (Job Application Tracker).\n"
            "Ниже приведён отчёт о письмах от работодателей (из скилла @job-application-tracker / Gmail) "
            "и список вакансий кандидата со статусом 'applied' из базы Job Filter.\n\n"
            "Твоя задача:\n"
            "1. Сопоставить компании и вакансии из отчёта со списком Applied-вакансий из базы (по названию компании и/или должности).\n"
            "   Если в базе несколько вакансий одной и той же реальной компании (включая варианты с доменом вроде `Agentplace` и `Agentplace.io`):\n"
            "   - ОБЯЗАТЕЛЬНО сверяй тему письма (`Subject`) и текст письма с названием должности (`title`) каждой вакансии (например, `Re: Forward Deployed Engineer` -> `Forward Deployed Engineer (AI Agents)`, а `Re: Application Backend Engineer` -> `Backend Engineer (AI)`).\n"
            "   - Привязывай каждое письмо СТРОГО к соответствующему ему `job_id` со своим `thread_id`, `email_url` и `email_subject`. НЕ дублируй одно письмо на другие вакансии той же компании, если в теме/тексте указана конкретная должность.\n"
            "   - Размножай обновление на все вакансии компании ТОЛЬКО если в письме вообще не указана конкретная должность.\n"
            "   ВАЖНО: Названия-заглушки вроде `Hirify Employer`, `Confidential`, `Unknown`, `Stealth`, `Upwork Client` — это РАЗНЫЕ анонимные работодатели, а НЕ одна компания! "
            "Для таких вакансий НИКОГДА не размножай одно письмо на несколько job_id и не сопоставляй их только по названию агрегатора/заглушки (например, «Hirify») — "
            "обновляй конкретный job_id ТОЛЬКО при точном совпадении должности или ID вакансии, и только если это письмо не относится к другой конкретной компании из списка.\n"
            "2. Для каждой затронутой вакансии определить статус (`stage`):\n"
            "   - `confirmed`: компания прислала подтверждение получения резюме/отклика (и пока нет ни отказа, ни приглашения).\n"
            "   - `ai_interview`: приглашение пройти интервью с AI-ассистентом / асинхронный видео-скрининг (HireVue, Mercor, Ribbon и т.п.).\n"
            "   - `hr_interview`: приглашение на HR-скрининг / созвон с рекрутером.\n"
            "   - `test_task`: прислали тестовое задание / онлайн-тест (HackerRank, Codility, take-home).\n"
            "   - `tech_interview`: приглашение на техническое интервью / лайвкодинг / system design.\n"
            "   - `final_interview`: приглашение на финальное интервью.\n"
            "   - `offer`: получен оффер.\n"
            "   - `rejected_by_company`: компания прислала отказ. Обязательно укажи причину отказа на русском языке в поле `reason`.\n"
            "   Для этапов интервью/тестового/оффера в `reason` укажи детали на русском языке, а в `email_url` / `thread_id` / `email_subject` — точную прямую ссылку на письмо (`https://mail.google.com/mail/u/0/#all/<thread_id>`) или Calendly/портал, `thread_id` письма и его тему.\n"
            "3. Если для компании было несколько писем — выбирай наиболее продвинутый актуальный статус (`offer` > `final_interview` > `tech_interview` > `test_task` > `hr_interview` > `ai_interview` > `rejected_by_company` > `confirmed`).\n"
            "4. Сформировать общую краткую сводку на русском языке в поле `summary`.\n\n"
            f"Формат ответа — СТРОГО валидный JSON по образцу:\n{TRACKER_OUTPUT_EXAMPLE}\n\n"
            f"--- СПИСОК APPLIED ВАКАНСИЙ В БАЗЕ ---\n{jobs_json}\n--- КОНЕЦ СПИСКА ВАКАНСИЙ ---\n\n"
            f"--- ОТЧЁТ @job-application-tracker / ПИСЬМА ---\n{report_text.strip()}\n--- КОНЕЦ ОТЧЁТА ---"
        )

    skill_tag = (skill_name or "@job-application-tracker").strip()
    if not skill_tag.startswith("@") and not skill_tag.startswith("/"):
        skill_tag = f"@{skill_tag}"

    return (
        f"{skill_tag}\n"
        "Используй скилл job-application-tracker (или доступные инструменты проверки почты/откликов), "
        "чтобы проверить статус моих откликов по списку компаний ниже:\n"
        "- какие компании прислали подтверждение (`confirmed`),\n"
        "- какие отклонили вакансию (`rejected_by_company`) и по какой причине (`reason`),\n"
        "- какие пригласили на HR-скрининг или интервью (`interview`).\n\n"
        f"Верни ответ СТРОГО в формате JSON по образцу:\n{TRACKER_OUTPUT_EXAMPLE}\n\n"
        f"--- СПИСОК APPLIED ВАКАНСИЙ В БАЗЕ ---\n{jobs_json}\n--- КОНЕЦ СПИСКА ВАКАНСИЙ ---"
    )


def _company_tokens(name: str | None) -> str:
    if not name:
        return ""
    s = re.sub(r"\.(io|ai|com|co|org|net|tech|dev|app|me|xyz)\b", "", name.lower())
    cleaned = re.sub(r"[^a-zA-Z0-9а-яА-ЯёЁ]+", " ", s).strip()
    # Убираем общие юридические суффиксы
    stop = {"inc", "llc", "ltd", "gmbh", "corp", "corporation", "co", "company", "group", "technologies", "technology", "software"}
    parts = [p for p in cleaned.split() if p not in stop]
    return " ".join(parts) if parts else cleaned


_SUBJECT_TITLE_STOPWORDS = frozenset({
    "re", "fwd", "fw", "application", "applied", "apply", "your", "for", "the", "and", "with",
    "from", "at", "in", "to", "of", "on", "a", "an", "role", "position", "job", "opening",
    "opportunity", "interview", "invitation", "next", "step", "steps", "update", "status",
    "thank", "you", "thanks", "regarding", "about", "new", "remote", "hybrid", "onsite",
    "contract", "full", "time", "part", "отклик", "вакансия", "на", "по", "в", "и", "с",
})


def _role_tokens(text: str | None) -> set[str]:
    if not text:
        return set()
    cleaned = re.sub(r"[^a-zA-Z0-9а-яА-ЯёЁ]+", " ", text.lower())
    return {
        tok for tok in cleaned.split()
        if len(tok) >= 2 and tok not in _SUBJECT_TITLE_STOPWORDS
    }


def _narrow_candidates_by_role(
    candidates: list[dict[str, Any]],
    title_raw: str | None,
    email_subject: str | None,
) -> list[dict[str, Any]]:
    """Сужает список вакансий одной компании по названию должности и/или теме письма (Subject)."""
    if len(candidates) <= 1:
        return candidates

    hint_texts = [t for t in ((title_raw or "").strip(), (email_subject or "").strip()) if t]
    if not hint_texts:
        return candidates

    # 1. Прямое подстрочное совпадение (самый точный сигнал)
    for hint in hint_texts:
        h_low = hint.lower()
        exact = [
            c for c in candidates
            if h_low in (c.get("title") or "").lower()
            or ((c.get("title") or "").strip() and (c.get("title") or "").lower() in h_low)
        ]
        if exact and len(exact) < len(candidates):
            return exact

    # 2. Пересечение значимых токенов должности из title/subject
    hint_tokens: set[str] = set()
    for hint in hint_texts:
        hint_tokens |= _role_tokens(hint)
    if not hint_tokens:
        return candidates

    scored: list[tuple[tuple[int, float], dict[str, Any]]] = []
    for c in candidates:
        c_tokens = _role_tokens(c.get("title"))
        if not c_tokens:
            scored.append(((0, 0.0), c))
            continue
        shared = hint_tokens & c_tokens
        # Отдаём приоритет числу совпавших токенов, при равенстве — Jaccard
        union = hint_tokens | c_tokens
        jaccard = len(shared) / len(union) if union else 0.0
        scored.append(((len(shared), jaccard), c))

    best_score = max(s for s, _ in scored)
    if best_score[0] <= 0:
        return candidates

    # Отбираем кандидатов с максимальным совпадением (только если реально сужает выборку)
    best_matches = [c for s, c in scored if s == best_score]
    return best_matches if best_matches else candidates


def match_updates_to_applied_jobs(
    raw_updates: list[dict[str, Any]],
    applied_jobs: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Сопоставляет элементы updates из ответа LLM с конкретными вакансиями из applied_jobs."""
    jobs_by_id = {str(j["job_id"]): j for j in applied_jobs if j.get("job_id")}
    matched_by_job_id: dict[str, dict[str, Any]] = {}

    for upd in raw_updates:
        if not isinstance(upd, dict):
            continue
        stage = normalize_stage(upd.get("stage") or upd.get("status"))
        reason = (upd.get("reason") or upd.get("details") or upd.get("note") or "").strip() or None
        raw_email_url = (upd.get("email_url") or upd.get("link") or upd.get("url") or "").strip() or None
        thread_id = (
            upd.get("thread_id")
            or upd.get("gmail_thread_id")
            or upd.get("message_id")
            or upd.get("gmail_message_id")
            or ""
        )
        thread_id = str(thread_id).strip() or None
        email_subject = (upd.get("email_subject") or upd.get("subject") or "").strip() or None
        jid = str(upd.get("job_id") or "").strip()
        comp_raw = (upd.get("company") or "").strip()
        title_raw = (upd.get("title") or "").strip().lower()

        target_jobs: list[dict[str, Any]] = []
        if jid and jid in jobs_by_id:
            target_jobs.append(jobs_by_id[jid])
        elif comp_raw and not _is_placeholder_company(comp_raw):
            upd_key = normalize_company_key(comp_raw)
            upd_tok = _company_tokens(comp_raw)
            candidates = []
            for job in applied_jobs:
                j_comp = job.get("company") or ""
                if _is_placeholder_company(j_comp):
                    continue
                j_key = normalize_company_key(j_comp)
                j_tok = _company_tokens(j_comp)
                if not j_key:
                    continue
                if j_key == upd_key or (j_tok and upd_tok and j_tok == upd_tok):
                    candidates.append(job)
                elif len(upd_tok) >= 4 and len(j_tok) >= 4 and (upd_tok in j_tok or j_tok in upd_tok):
                    candidates.append(job)

            if len(candidates) > 1:
                target_jobs = _narrow_candidates_by_role(candidates, title_raw, email_subject)
            else:
                target_jobs = candidates

        for tj in target_jobs:
            t_id = str(tj["job_id"])
            target_company = tj.get("company") or comp_raw
            normalized_raw_url = normalize_gmail_email_url(
                raw_email_url,
                company=target_company,
                email_subject=email_subject,
                title=tj.get("title"),
            )
            authuser = _extract_gmail_authuser(raw_email_url)
            direct_gmail_url = build_gmail_direct_url(thread_id, authuser=authuser)
            if normalized_raw_url and not is_generic_gmail_search_url(normalized_raw_url):
                resolved_url = normalized_raw_url
            elif direct_gmail_url:
                resolved_url = direct_gmail_url
            else:
                resolved_url = normalized_raw_url
            if not resolved_url and (stage in ACTIVE_INTERVIEW_STAGES or stage == "offer" or email_subject):
                resolved_url = build_gmail_search_url(
                    target_company,
                    email_subject,
                    title=tj.get("title"),
                    authuser=authuser,
                )

            existing = matched_by_job_id.get(t_id)
            if existing:
                old_prio = STAGE_PRIORITY.get(existing["stage"], 0)
                new_prio = STAGE_PRIORITY.get(stage, 0)
                if new_prio > old_prio or (new_prio == old_prio and reason and not existing.get("reason")):
                    matched_by_job_id[t_id] = {
                        "job_id": t_id,
                        "company": tj.get("company"),
                        "title": tj.get("title"),
                        "stage": stage,
                        "reason": reason or existing.get("reason"),
                        "email_url": resolved_url or existing.get("email_url"),
                    }
            else:
                matched_by_job_id[t_id] = {
                    "job_id": t_id,
                    "company": tj.get("company"),
                    "title": tj.get("title"),
                    "stage": stage,
                    "reason": reason,
                    "email_url": resolved_url,
                }

    # Защита от ложного размножения одного письма на обезличенные вакансии (например, Hirify Employer):
    # 1) если письмо уже принадлежит конкретной реальной компании в базе или в текущем батче — не крепим его к заглушке;
    # 2) если одно и то же письмо прилипло сразу к >= 2 обезличенным вакансиям — это ошибочный fan-out, отбрасываем его.
    real_email_keys: set[str] = set()
    for job in applied_jobs:
        if not _is_placeholder_company(job.get("company")):
            ekey = _extract_canonical_email_key(job.get("application_email_url"))
            if ekey:
                real_email_keys.add(ekey)
    for upd in matched_by_job_id.values():
        if not _is_placeholder_company(upd.get("company")):
            ekey = _extract_canonical_email_key(upd.get("email_url"))
            if ekey:
                real_email_keys.add(ekey)

    placeholder_email_counts: dict[str, int] = {}
    for upd in matched_by_job_id.values():
        if _is_placeholder_company(upd.get("company")):
            ekey = _extract_canonical_email_key(upd.get("email_url"))
            if ekey:
                placeholder_email_counts[ekey] = placeholder_email_counts.get(ekey, 0) + 1

    filtered_updates: list[dict[str, Any]] = []
    for upd in matched_by_job_id.values():
        if _is_placeholder_company(upd.get("company")):
            ekey = _extract_canonical_email_key(upd.get("email_url"))
            if ekey and ekey in real_email_keys:
                logger.warning(
                    "Tracker sync: skipping placeholder job %s (%s) — email %s already belongs to a specific company",
                    upd.get("job_id"),
                    upd.get("company"),
                    ekey,
                )
                continue
            if ekey and placeholder_email_counts.get(ekey, 0) > 1:
                logger.warning(
                    "Tracker sync: skipping ambiguous fan-out of email %s onto placeholder job %s (%s)",
                    ekey,
                    upd.get("job_id"),
                    upd.get("company"),
                )
                continue
        filtered_updates.append(upd)

    return filtered_updates


def parse_tracker_report_heuristic(
    report_text: str,
    applied_jobs: list[dict[str, Any]],
) -> dict[str, Any]:
    """Детерминированный парсер отчёта @job-application-tracker (фолбэк, если LLM недоступен или передан JSON/таблица)."""
    text = (report_text or "").strip()
    if not text:
        return {"summary": "", "updates": []}

    # 1. Пробуем распарсить как JSON, если пользователь вставил JSON
    try:
        obj = extract_json_object(text)
        if isinstance(obj.get("updates"), list):
            matched = match_updates_to_applied_jobs(obj["updates"], applied_jobs)
            return {
                "summary": obj.get("summary") or f"Сопоставлено вакансий из JSON: {len(matched)}",
                "updates": matched,
            }
    except Exception:
        pass

    # 2. Построчный разбор текста / Markdown-таблиц / списков с поиском названий компаний из applied_jobs
    raw_updates: list[dict[str, Any]] = []
    current_section_stage: str | None = None

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        low = line.lower()

        # Проверяем, не является ли строка заголовком секции
        if line.startswith("#") or line.endswith(":") or (len(line) < 70 and ("**" in line or line.isupper())):
            if any(w in low for w in ("offer", "оффер")):
                current_section_stage = "offer"
            elif any(w in low for w in ("final", "финал")):
                current_section_stage = "final_interview"
            elif any(w in low for w in ("technical", "tech", "техническ", "техсобес")):
                current_section_stage = "tech_interview"
            elif any(w in low for w in ("test task", "assessment", "тестов")):
                current_section_stage = "test_task"
            elif any(w in low for w in ("ai interview", "ai-интервью", "ии-интервью", "аи интервью", "видео-интервью")):
                current_section_stage = "ai_interview"
            elif any(w in low for w in ("hr", "скрининг", "screening")):
                current_section_stage = "hr_interview"
            elif any(w in low for w in ("interview", "интервью", "приглаш", "собеседован")):
                current_section_stage = "interview"
            elif any(w in low for w in ("reject", "declin", "отказ", "отклон")):
                current_section_stage = "rejected_by_company"
            elif any(w in low for w in ("confirm", "acknowledg", "received", "подтвержд", "получен")):
                current_section_stage = "confirmed"

        # Ищем упоминание любой компании из applied_jobs в строке
        for job in applied_jobs:
            comp = (job.get("company") or "").strip()
            if not comp or _is_placeholder_company(comp) or len(comp) < 2:
                continue
            comp_tok = _company_tokens(comp)
            # Проверяем вхождение названия компании или её основного токена
            comp_matched = False
            if re.search(r"(?<!\w)" + re.escape(comp.lower()) + r"(?!\w)", low):
                comp_matched = True
            elif len(comp_tok) >= 4 and re.search(r"(?<!\w)" + re.escape(comp_tok) + r"(?!\w)", low):
                comp_matched = True

            if not comp_matched:
                continue

            # Определяем stage из самой строки или из текущей секции
            line_stage = None
            if any(w in low for w in ("offer", "оффер")):
                line_stage = "offer"
            elif any(w in low for w in ("final interview", "финальн")):
                line_stage = "final_interview"
            elif any(w in low for w in ("technical interview", "tech interview", "system design", "live coding", "техническ", "техсобес")):
                line_stage = "tech_interview"
            elif any(w in low for w in ("test task", "take-home", "hackerrank", "codility", "тестов")):
                line_stage = "test_task"
            elif any(w in low for w in ("ai interview", "ai-интервью", "ии-интервью", "аи интервью", "hirevue", "mercor", "ribbon", "ai assistant", "видео-интервью")):
                line_stage = "ai_interview"
            elif any(w in low for w in ("hr-скрин", "hr скрин", "hr interview", "recruiter call", "скрининг с hr")):
                line_stage = "hr_interview"
            elif any(w in low for w in ("interview", "screen", "интервью", "скрининг", "приглаш", "созвон", "call")):
                line_stage = "interview"
            elif any(w in low for w in ("reject", "declin", "unfortunately", "not moving", "отказ", "отклон", "не подош", "других кандидат")):
                line_stage = "rejected_by_company"
            elif any(w in low for w in ("confirm", "received", "acknowledg", "thank you for applying", "подтвержд", "получен отклик", "заявка принята")):
                line_stage = "confirmed"
            else:
                line_stage = current_section_stage

            if not line_stage:
                continue

            # Извлекаем причину/комментарий после тире, двоеточия или вертикальной черты
            reason = None
            cleaned_line = re.sub(r"^[\-\*\d\.\|\s]+", "", line).strip("| ").strip()
            if "|" in cleaned_line:
                parts = [p.strip() for p in cleaned_line.split("|") if p.strip()]
                if len(parts) >= 3:
                    reason = parts[-1]
            if not reason:
                for sep in (" — ", " - ", ": ", " – "):
                    if sep in cleaned_line:
                        tail = cleaned_line.split(sep, 1)[1].strip()
                        if tail and tail.lower() != comp.lower():
                            reason = tail
                            break

            url_match = re.search(r"https?://[^\s\)\]\>\"']+", line)
            found_url = url_match.group(0).rstrip(".,;|") if url_match else None

            raw_updates.append({
                "company": comp,
                "stage": line_stage,
                "reason": reason,
                "email_url": found_url,
            })

    matched = match_updates_to_applied_jobs(raw_updates, applied_jobs)
    return {
        "summary": f"Разобрано по тексту отчёта: найдено совпадений {len(matched)}",
        "updates": matched,
    }


def sync_tracker_with_llm(
    applied_jobs: list[dict[str, Any]],
    report_text: str | None = None,
    skill_name: str = "@job-application-tracker",
    model: str | None = None,
    timeout_sec: int = config.JOB_ENRICH_TIMEOUT_SEC,
) -> dict[str, Any]:
    """Синхронизирует статусы Applied-вакансий через LLM (`agy` CLI) или разбор отчёта @job-application-tracker."""
    if not applied_jobs:
        return {
            "summary": "В разделе Applied пока нет вакансий для сверки.",
            "updates": [],
            "used_llm": False,
        }

    prompt = build_llm_sync_prompt(
        applied_jobs=applied_jobs,
        report_text=report_text,
        skill_name=skill_name,
    )
    allow_skills = not bool(report_text and report_text.strip())

    try:
        raw = run_agy(
            prompt=prompt,
            model=model,
            timeout_sec=timeout_sec,
            allow_skills=allow_skills,
        )
        data = extract_json_object(raw)
        raw_updates = data.get("updates") if isinstance(data.get("updates"), list) else []
        matched = match_updates_to_applied_jobs(raw_updates, applied_jobs)
        # Если LLM вернула текст, но мало совпадений в JSON, а у нас есть report_text — дополним эвристикой
        if report_text and not matched:
            heur = parse_tracker_report_heuristic(report_text, applied_jobs)
            matched = heur["updates"]
        return {
            "summary": data.get("summary") or f"Обновлено статусов вакансий: {len(matched)}",
            "updates": matched,
            "used_llm": True,
        }
    except Exception as e:
        logger.warning("LLM tracker sync failed (%s), trying heuristic parser if report_text is provided", e)
        if report_text and report_text.strip():
            heur = parse_tracker_report_heuristic(report_text, applied_jobs)
            return {
                "summary": heur["summary"],
                "updates": heur["updates"],
                "used_llm": False,
                "fallback_reason": str(e),
            }
        raise LLMError(
            f"Не удалось получить данные напрямую через agy CLI ({e}). "
            "Скопируйте промпт для @job-application-tracker в веб-Gemini и вставьте полученный отчёт в поле ниже."
        ) from e
