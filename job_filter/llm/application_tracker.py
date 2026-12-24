"""LLM-интеграция со скиллом @job-application-tracker для синхронизации статусов откликов."""
import json
import logging
from typing import Any

from job_filter import config
from job_filter.llm.agy_client import LLMError, extract_json_object, run_agy
from job_filter.tracker.gmail_urls import (
    _extract_canonical_email_key,
    _extract_gmail_authuser,
    build_gmail_direct_url,
    build_gmail_search_url,
    is_generic_gmail_search_url,
    normalize_gmail_email_url,
)
from job_filter.tracker.matching import (
    ACTIVE_INTERVIEW_STAGES,
    STAGE_PRIORITY,
    VALID_APPLICATION_STAGES,
    _company_tokens,
    _find_matching_jobs_by_company_and_role,
    _is_placeholder_company,
    _narrow_candidates_by_role,
    _role_tokens,
    match_updates_to_applied_jobs,
    normalize_discovered_applications,
    normalize_stage,
    parse_tracker_report_heuristic,
)

logger = logging.getLogger(__name__)

TRACKER_OUTPUT_EXAMPLE = """{
  "summary": "Краткая сводка на русском: сколько компаний прислали подтверждение, позвали на AI/HR/тех-интервью, тестовое, оффер или отказали, и сколько найдено новых откликов вне базы",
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
  ],
  "new_applications": [
    {
      "company": "Stripe",
      "title": "Staff Backend Engineer",
      "stage": "hr_interview",
      "reason": "Приглашение на HR-скрининг по отклику вне базы Job Filter",
      "email_url": "https://mail.google.com/mail/u/0/#all/195a3b2c1d4e5f6b",
      "thread_id": "195a3b2c1d4e5f6b",
      "email_subject": "Interview invitation - Staff Backend Engineer at Stripe",
      "date": "2026-12-10"
    }
  ]
}"""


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
            "4. НОВЫЕ ОТКЛИКИ ВНЕ БАЗЫ (`new_applications`): если среди писем есть реальные ответы по откликам на вакансии в ДРУГИХ компаниях (которых НЕТ в списке Applied-вакансий ниже) — подтверждение отклика (`confirmed`), отказ (`rejected_by_company`), приглашение на интервью/тестовое (`ai_interview`, `hr_interview`, `test_task`, `tech_interview`, `final_interview`) или оффер (`offer`) — добавь их в массив `new_applications` с полями `company`, `title`, `stage`, `reason`, `email_url`, `thread_id`, `email_subject`, `date` (YYYY-MM-DD из даты письма).\n"
            "   СТРОГО НЕ включай в `new_applications`: дайджесты и подборки вакансий (LinkedIn/Indeed/Glassdoor/Hirify job alerts), рекламные рассылки («special offer», скидки), уведомления сервисов и холодные письма без факта отклика.\n"
            "   Если по одной и той же новой компании и должности было несколько писем — объедини их в одну запись с наиболее продвинутой актуальной стадией (а если позже пришёл отказ — `rejected_by_company`).\n"
            "5. Сформировать общую краткую сводку на русском языке в поле `summary`.\n\n"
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
        "- какие пригласили на HR-скрининг или интервью (`interview`),\n"
        "- а также выдели в `new_applications` реальные ответы по откликам в других компаниях, которых нет в списке ниже (без рассылок и job alerts).\n\n"
        f"Верни ответ СТРОГО в формате JSON по образцу:\n{TRACKER_OUTPUT_EXAMPLE}\n\n"
        f"--- СПИСОК APPLIED ВАКАНСИЙ В БАЗЕ ---\n{jobs_json}\n--- КОНЕЦ СПИСКА ВАКАНСИЙ ---"
    )


def sync_tracker_with_llm(
    applied_jobs: list[dict[str, Any]],
    report_text: str | None = None,
    skill_name: str = "@job-application-tracker",
    model: str | None = None,
    timeout_sec: int = config.JOB_ENRICH_TIMEOUT_SEC,
    all_jobs: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Синхронизирует статусы Applied-вакансий через LLM (`agy` CLI) или разбор отчёта @job-application-tracker."""
    if not applied_jobs and not (report_text and report_text.strip()):
        return {
            "summary": "В разделе Applied пока нет вакансий для сверки.",
            "updates": [],
            "discovered_applications": [],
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
        raw_new_apps = (
            data.get("new_applications")
            if isinstance(data.get("new_applications"), list)
            else []
        )
        discovered, reclassified = normalize_discovered_applications(
            raw_new_apps,
            applied_jobs,
            all_jobs=all_jobs,
        )
        combined_raw_updates = list(raw_updates) + reclassified
        matched = match_updates_to_applied_jobs(combined_raw_updates, applied_jobs)
        # Если LLM вернула текст, но мало совпадений в JSON, а у нас есть report_text — дополним эвристикой
        if report_text and not matched and applied_jobs:
            heur = parse_tracker_report_heuristic(report_text, applied_jobs)
            matched = heur["updates"]
        return {
            "summary": data.get("summary") or f"Обновлено статусов вакансий: {len(matched)}",
            "updates": matched,
            "discovered_applications": discovered,
            "used_llm": True,
        }
    except Exception as e:
        logger.warning("LLM tracker sync failed (%s), trying heuristic parser if report_text is provided", e)
        if report_text and report_text.strip():
            heur = parse_tracker_report_heuristic(report_text, applied_jobs)
            return {
                "summary": heur["summary"],
                "updates": heur["updates"],
                "discovered_applications": [],
                "used_llm": False,
                "fallback_reason": str(e),
            }
        raise LLMError(
            f"Не удалось получить данные напрямую через agy CLI ({e}). "
            "Скопируйте промпт для @job-application-tracker в веб-Gemini и вставьте полученный отчёт в поле ниже."
        ) from e
