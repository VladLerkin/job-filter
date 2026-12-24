"""Стадии откликов, матчинг обновлений трекера с вакансиями и эвристический парсер отчётов."""
import logging
import re
from typing import Any

from job_filter.llm.agy_client import extract_json_object
from job_filter.tracker.gmail_urls import (
    _extract_canonical_email_key,
    _extract_gmail_authuser,
    _is_placeholder_company,
    build_gmail_direct_url,
    build_gmail_search_url,
    is_generic_gmail_search_url,
    normalize_gmail_email_url,
)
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


def _is_placeholder_company(company: str | None) -> bool:
    """Возвращает True для обезличенных заглушек вроде Hirify Employer, Confidential, Unknown, Upwork Client."""
    return is_generic_company(normalize_company(company))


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


_DISCOVERABLE_STAGES = frozenset({
    "confirmed",
    "ai_interview",
    "hr_interview",
    "interview",
    "test_task",
    "tech_interview",
    "final_interview",
    "offer",
    "rejected_by_company",
})


def _find_matching_jobs_by_company_and_role(
    company_raw: str,
    title_raw: str | None,
    email_subject: str | None,
    jobs: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Ищет вакансии в списке по совпадению компании и (при наличии нескольких) должности/темы письма."""
    if not company_raw or _is_placeholder_company(company_raw):
        return []
    upd_key = normalize_company_key(company_raw)
    upd_tok = _company_tokens(company_raw)
    if not upd_key:
        return []

    candidates: list[dict[str, Any]] = []
    for job in jobs:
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
        return _narrow_candidates_by_role(candidates, title_raw, email_subject)
    return candidates


def normalize_discovered_applications(
    raw_new_apps: list[dict[str, Any]],
    applied_jobs: list[dict[str, Any]],
    all_jobs: list[dict[str, Any]] | None = None,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Нормализует найденные вне базы отклики (`new_applications`).

    Возвращает кортеж `(discovered, reclassified_updates)`:
    - `discovered`: новые отклики, которых нет среди `applied_jobs` (готовы к апруву пользователем);
    - `reclassified_updates`: элементы, которые на самом деле совпали с существующими `applied_jobs`
      (перенаправляются в `match_updates_to_applied_jobs`, чтобы отработала защита приоритетов стадий).
    """
    if not raw_new_apps:
        return [], []

    applied_email_keys: set[str] = set()
    for j in applied_jobs:
        ekey = _extract_canonical_email_key(j.get("application_email_url"))
        if ekey:
            applied_email_keys.add(ekey)

    non_applied_jobs = [
        j for j in (all_jobs or [])
        if (j.get("user_status") or "new") != "applied"
    ]

    discovered_by_key: dict[str, dict[str, Any]] = {}
    reclassified_updates: list[dict[str, Any]] = []

    for item in raw_new_apps:
        if not isinstance(item, dict):
            continue
        company = (item.get("company") or "").strip()
        if not company or _is_placeholder_company(company):
            continue

        stage = normalize_stage(item.get("stage") or item.get("status"))
        if stage not in _DISCOVERABLE_STAGES:
            continue

        email_subject = (item.get("email_subject") or item.get("subject") or "").strip() or None
        title = (item.get("title") or "").strip() or (email_subject or "Role from email")
        reason = (item.get("reason") or item.get("details") or item.get("note") or "").strip() or None
        raw_email_url = (item.get("email_url") or item.get("link") or item.get("url") or "").strip() or None
        thread_id = (
            item.get("thread_id")
            or item.get("gmail_thread_id")
            or item.get("message_id")
            or item.get("gmail_message_id")
            or ""
        )
        thread_id = str(thread_id).strip() or None
        raw_date = (item.get("date") or item.get("applied_at") or "").strip() or None
        applied_at = raw_date[:10] if raw_date and re.match(r"^\d{4}-\d{2}-\d{2}", raw_date) else None

        normalized_raw_url = normalize_gmail_email_url(
            raw_email_url,
            company=company,
            email_subject=email_subject,
            title=title,
        )
        authuser = _extract_gmail_authuser(raw_email_url)
        direct_gmail_url = build_gmail_direct_url(thread_id, authuser=authuser)
        if normalized_raw_url and not is_generic_gmail_search_url(normalized_raw_url):
            resolved_url = normalized_raw_url
        elif direct_gmail_url:
            resolved_url = direct_gmail_url
        else:
            resolved_url = normalized_raw_url
        if not resolved_url:
            resolved_url = build_gmail_search_url(
                company,
                email_subject,
                title=title,
                authuser=authuser,
            )

        # 1. Если письмо уже привязано к существующему Applied-отклику — перенаправляем в updates
        ekey = _extract_canonical_email_key(resolved_url)
        if ekey and ekey in applied_email_keys:
            reclassified_updates.append({
                "company": company,
                "title": title,
                "stage": stage,
                "reason": reason,
                "email_url": resolved_url,
                "thread_id": thread_id,
                "email_subject": email_subject,
            })
            continue

        # 2. Если компания (+ роль, если их несколько) уже есть в Applied — перенаправляем в updates
        applied_matches = _find_matching_jobs_by_company_and_role(
            company, title, email_subject, applied_jobs
        )
        if applied_matches:
            # Проверяем: если в Applied та же компания и нет явного конфликта ролей,
            # либо совпали токены роли — считаем это обновлением существующего Applied-отклика
            title_tokens = _role_tokens(title)
            matched_existing = None
            for am in applied_matches:
                am_tokens = _role_tokens(am.get("title"))
                if not title_tokens or not am_tokens or (title_tokens & am_tokens):
                    matched_existing = am
                    break
            if matched_existing:
                reclassified_updates.append({
                    "job_id": matched_existing.get("job_id"),
                    "company": matched_existing.get("company") or company,
                    "title": matched_existing.get("title") or title,
                    "stage": stage,
                    "reason": reason,
                    "email_url": resolved_url,
                    "thread_id": thread_id,
                    "email_subject": email_subject,
                })
                continue

        # 3. Проверяем, есть ли эта вакансия в базе среди не-Applied (new / saved / hidden / rejected)
        existing_job_id: str | None = None
        existing_user_status: str | None = None
        if non_applied_jobs:
            db_matches = _find_matching_jobs_by_company_and_role(
                company, title, email_subject, non_applied_jobs
            )
            if db_matches:
                title_tokens = _role_tokens(title)
                for dm in db_matches:
                    dm_tokens = _role_tokens(dm.get("title"))
                    if not title_tokens or not dm_tokens or (title_tokens & dm_tokens):
                        existing_job_id = str(dm.get("job_id"))
                        existing_user_status = dm.get("user_status") or "new"
                        break

        # 4. Дедуплицируем внутри discovered_applications по (company_key, role_key) или existing_job_id
        comp_key = normalize_company_key(company) or company.lower()
        role_key = " ".join(sorted(_role_tokens(title))) or title.lower()
        dedup_key = f"job:{existing_job_id}" if existing_job_id else f"{comp_key}::{role_key}"

        candidate = {
            "company": company,
            "title": title,
            "stage": stage,
            "reason": reason,
            "email_url": resolved_url,
            "thread_id": thread_id,
            "email_subject": email_subject,
            "applied_at": applied_at,
            "existing_job_id": existing_job_id,
            "existing_user_status": existing_user_status,
        }

        prev = discovered_by_key.get(dedup_key)
        if not prev:
            discovered_by_key[dedup_key] = candidate
        else:
            old_prio = STAGE_PRIORITY.get(prev["stage"], 0)
            new_prio = STAGE_PRIORITY.get(stage, 0)
            # Отказ компании перебивает активные стадии (кроме оффера), иначе берём более высокую стадию
            replace_stage = (
                (stage == "rejected_by_company" and prev["stage"] != "offer")
                or (prev["stage"] != "rejected_by_company" and new_prio > old_prio)
                or (prev["stage"] == "rejected_by_company" and stage == "offer")
            )
            if replace_stage:
                discovered_by_key[dedup_key] = {
                    **candidate,
                    "reason": reason or prev.get("reason"),
                    "email_url": resolved_url or prev.get("email_url"),
                    "applied_at": prev.get("applied_at") or applied_at,
                }
            else:
                if reason and not prev.get("reason"):
                    prev["reason"] = reason
                if resolved_url and (not prev.get("email_url") or is_generic_gmail_search_url(prev.get("email_url"))):
                    prev["email_url"] = resolved_url

    return list(discovered_by_key.values()), reclassified_updates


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
