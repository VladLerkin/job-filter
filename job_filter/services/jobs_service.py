"""Сервис работы со списком вакансий: агрегация статистики, фильтрация по вкладкам, ATS-метки и сортировка."""
from collections import Counter
from datetime import datetime, timedelta, timezone
import json
import logging
import sqlite3
import uuid

from job_filter import config
from job_filter.llm.application_tracker import (
    ACTIVE_INTERVIEW_STAGES,
    normalize_gmail_email_url,
)
from job_filter.repositories import blacklist_repo, jobs_repo
from job_filter.repositories.jobs_repo import _UNSET
from job_filter.services.blacklist_service import last_opened_tracker
from job_filter.utils.urls import (
    ATS_DOMAIN_ALIASES,
    extract_root_domain,
    find_domain_in_map,
    normalize_company_key,
)

logger = logging.getLogger(__name__)


def parse_auto_reject(reject_reason: str | None, score: int | None) -> tuple[str, str]:
    rr = (reject_reason or "").strip()
    if "single_country_lock:" in rr:
        target = rr.split(":", 1)[1]
        return "location", f"Ограничение по стране: {target}"
    elif "country_pool_lock:" in rr:
        targets = rr.split(":", 1)[1]
        return "location", f"Закрытый пул стран: {targets}"
    elif "onsite_abroad_lock:" in rr:
        target = rr.split(":", 1)[1]
        return "location", f"Офис / Гибрид за рубежом: {target}"
    elif "geo_ineligible:" in rr:
        target = rr.split(":", 1)[1]
        return "location", f"Недоступна локация: {target}"
    elif rr == "business_travel_required" or "business_travel:" in rr:
        return "location", "Требуются регулярные командировки / выезды"
    elif rr == "us_only_lock":
        return "location", "Только США (US only)"
    elif rr == "ru_only_lock":
        return "location", "Только РФ / RU"
    elif rr == "ru_physical_residency_lock":
        return "location", "Требуется нахождение строго на территории РФ"
    elif "low_score" in rr or (score is not None and score < config.FAIR_SCORE_THRESHOLD):
        sc = score if score is not None else (rr.split(":", 1)[1] if ":" in rr else "?")
        return "low_score", f"Низкий скор ИИ: {sc}/100"
    elif rr == "missing_keywords":
        return "missing_keywords", "Отсутствуют ключевые слова в описании"
    elif rr == "excluded_title":
        return "excluded_title", "Неподходящая должность / профиль"
    elif "excluded_seniority:" in rr:
        level = rr.split(":", 1)[1]
        return "seniority", f"Неподходящий грейд: {level}"
    elif "required_language:" in rr:
        lang = rr.split(":", 1)[1]
        return "language", f"Требуется язык: {lang}"
    elif "excluded_industry:" in rr:
        ind = rr.split(":", 1)[1]
        return "industry", f"Исключенная отрасль: {ind}"
    elif "bad_board:" in rr:
        bb = rr.split(":", 1)[1]
        return "bad_board", f"Чёрный список ATS: {bb}"
    elif "contract_lock:" in rr:
        c = rr.split(":", 1)[1]
        return "contract", f"Формат контракта: {c}"
    elif rr:
        return "other", f"Фильтр: {rr}"
    else:
        return "unmatched", "Не соответствует критериям отбора"


def list_jobs(conn: sqlite3.Connection, tab: str = "actionable") -> dict:
    rows = jobs_repo.list_all(conn, include_description=False)
    bad_rows = blacklist_repo.list_boards(conn)
    comp_rows = blacklist_repo.list_companies(conn)

    bad_map = {r["domain"].lower(): (r["reason"] or "В чёрном списке / форма не заполняется") for r in bad_rows}
    for src, dst in ATS_DOMAIN_ALIASES.items():
        if src in bad_map and dst not in bad_map:
            bad_map[dst] = bad_map[src]

    comp_ats_map = {r["company_key"]: r["ats_domain"] for r in comp_rows}

    top_thr = config.TOP_SCORE_THRESHOLD
    good_thr = config.GOOD_SCORE_THRESHOLD
    fair_thr = config.FAIR_SCORE_THRESHOLD

    stats = {
        "total_in_db": len(rows),
        "top_match": 0,
        "good_match": 0,
        "fair_match": 0,
        "actionable": 0,
        "pending_llm": 0,
        "applied": 0,
        "applied_waiting": 0,
        "applied_confirmed": 0,
        "applied_interview": 0,
        "applied_offer": 0,
        "applied_no_response": 0,
        "applied_rejected": 0,
        "rejected": 0,
        "rejected_user": 0,
        "rejected_auto": 0,
        "bad_boards_count": len(bad_rows),
        "app_version": config.APP_VERSION,
    }

    items = []
    for r in rows:
        d = dict(r)
        u_status = d.get("user_status") or "new"
        score = d.get("score")
        has_desc = bool(d.get("has_description") or d.get("description"))
        d["has_description"] = has_desc
        reject_reason = d.get("reject_reason")

        # Определение источника и категории отсева
        is_user_rejected = u_status in ("hidden", "rejected")
        is_auto_rejected = (u_status != "saved") and (
            (score is not None and (score < fair_thr or d.get("matched") == 0)) or bool(reject_reason)
        )
        is_rejected = is_user_rejected or is_auto_rejected

        # Подсчет статистики
        if u_status == "applied":
            stats["applied"] += 1
            app_stage = d.get("application_stage") or "applied"
            d["application_stage"] = app_stage
            if app_stage == "confirmed":
                stats["applied_confirmed"] += 1
            elif app_stage in ACTIVE_INTERVIEW_STAGES:
                stats["applied_interview"] += 1
            elif app_stage == "offer":
                stats["applied_offer"] += 1
            elif app_stage == "no_response":
                stats["applied_no_response"] += 1
            elif app_stage == "rejected_by_company":
                stats["applied_rejected"] += 1
            else:
                stats["applied_waiting"] += 1
        elif u_status == "saved":
            if score is not None and score >= top_thr:
                stats["top_match"] += 1
            elif score is not None and score >= good_thr:
                stats["good_match"] += 1
            else:
                stats["fair_match"] += 1
        elif is_user_rejected:
            stats["rejected"] += 1
            stats["rejected_user"] += 1
        elif score is not None:
            if d.get("matched") == 1 and score >= top_thr:
                stats["top_match"] += 1
            elif d.get("matched") == 1 and good_thr <= score < top_thr:
                stats["good_match"] += 1
            elif d.get("matched") == 1 and fair_thr <= score < good_thr:
                stats["fair_match"] += 1
            else:
                stats["rejected"] += 1
                stats["rejected_auto"] += 1
        elif has_desc and not reject_reason:
            stats["pending_llm"] += 1
        else:
            stats["rejected"] += 1
            stats["rejected_auto"] += 1

        # Фильтрация по выбранной вкладке
        in_tab = False
        if tab == "applied":
            in_tab = u_status == "applied"
        elif tab == "pending":
            in_tab = (
                score is None
                and has_desc
                and not reject_reason
                and u_status not in ("hidden", "rejected", "saved")
            )
        elif tab == "rejected":
            in_tab = is_rejected
        elif tab == "top":
            in_tab = (u_status == "saved" and score is not None and score >= top_thr) or (
                u_status not in ("applied", "hidden", "rejected", "saved")
                and d.get("matched") == 1
                and score is not None
                and score >= top_thr
            )
        elif tab == "good":
            in_tab = (u_status == "saved" and score is not None and good_thr <= score < top_thr) or (
                u_status not in ("applied", "hidden", "rejected", "saved")
                and d.get("matched") == 1
                and score is not None
                and good_thr <= score < top_thr
            )
        elif tab == "fair":
            in_tab = (u_status == "saved" and (score is None or score < good_thr)) or (
                u_status not in ("applied", "hidden", "rejected", "saved")
                and d.get("matched") == 1
                and score is not None
                and fair_thr <= score < good_thr
            )
        else:  # actionable (top + good + fair: score >= fair_thr)
            in_tab = u_status == "saved" or (
                u_status not in ("applied", "hidden", "rejected", "saved")
                and d.get("matched") == 1
                and score is not None
                and score >= fair_thr
            )

        if not in_tab:
            continue

        # Десериализация JSON и вычисление ATS-меток выполняются ТОЛЬКО для вакансий выбранной вкладки
        enrichment = None
        score_details = None
        if d.get("enrichment_json"):
            try:
                enrichment = json.loads(d["enrichment_json"])
            except Exception:
                enrichment = None
        if d.get("score_details_json"):
            try:
                score_details = json.loads(d["score_details_json"])
            except Exception:
                score_details = None

        d["enrichment"] = enrichment
        d["score_details"] = score_details
        d.pop("enrichment_json", None)
        d.pop("score_details_json", None)

        stage_history = []
        if d.get("application_stage_history_json"):
            try:
                parsed_hist = json.loads(d["application_stage_history_json"])
                if isinstance(parsed_hist, list):
                    stage_history = parsed_hist
            except Exception:
                stage_history = []
        d["application_stage_history"] = stage_history
        d.pop("application_stage_history_json", None)

        interview_plan = []
        if d.get("interview_plan_json"):
            try:
                parsed_plan = json.loads(d["interview_plan_json"])
                if isinstance(parsed_plan, list):
                    interview_plan = [x for x in parsed_plan if isinstance(x, dict)]
            except Exception:
                interview_plan = []
        d["interview_plan"] = interview_plan
        d.pop("interview_plan_json", None)

        if d.get("application_email_url"):
            d["application_email_url"] = normalize_gmail_email_url(
                d["application_email_url"],
                company=d.get("company"),
                title=d.get("title"),
            )

        comp_key = normalize_company_key(d.get("company"))
        ats_dom = (
            d.get("ats_domain")
            or extract_root_domain(d.get("apply_url"))
            or comp_ats_map.get(comp_key)
        )
        d["ats_domain"] = ats_dom

        bad_reason = None
        if ats_dom:
            matched_key = find_domain_in_map(ats_dom, bad_map)
            if matched_key:
                bad_reason = bad_map[matched_key]
        if not bad_reason and comp_key and f"company:{comp_key}" in bad_map:
            bad_reason = bad_map[f"company:{comp_key}"]
            if not d["ats_domain"]:
                d["ats_domain"] = f"company:{comp_key}"

        d["is_bad_board"] = bad_reason is not None
        d["bad_board_reason"] = bad_reason

        if is_user_rejected:
            d["rejection_source"] = "user"
            d["rejection_category"] = "user_manual" if u_status == "rejected" else "user_hidden"
            d["rejection_reason_display"] = d.get("user_reject_reason") or (
                "Скрыто в корзину" if u_status == "hidden" else "Без указания причины"
            )
        elif is_auto_rejected:
            d["rejection_source"] = "auto"
            cat, label = parse_auto_reject(reject_reason, score)
            d["rejection_category"] = cat
            d["rejection_reason_display"] = label
        else:
            d["rejection_source"] = None
            d["rejection_category"] = None
            d["rejection_reason_display"] = None

        items.append(d)

    stats["actionable"] = stats["top_match"] + stats["good_match"] + stats["fair_match"]

    def sort_key(item: dict):
        not_bad_board = 0 if item.get("is_bad_board") else 1
        sd = item.get("score_details") or {}
        clean_title = 1 if sd.get("has_clean_title", True) else 0
        sc = item.get("score") if item.get("score") is not None else -1
        dt = item.get("date_posted") or ""
        if tab == "applied":
            stage_order = {
                "offer": 10,
                "final_interview": 9,
                "tech_interview": 8,
                "test_task": 7,
                "hr_interview": 6,
                "interview": 6,
                "ai_interview": 5,
                "confirmed": 3,
                "applied": 2,
                "no_response": 1,
                "rejected_by_company": 0,
            }.get(item.get("application_stage") or "applied", 2)
            applied_dt = item.get("applied_at") or item.get("application_updated_at") or dt
            return (stage_order, applied_dt, not_bad_board, clean_title, sc)
        return (not_bad_board, clean_title, sc, dt)

    items.sort(key=sort_key, reverse=True)
    return {"stats": stats, "jobs": items, "last_opened_job": last_opened_tracker.get()}


def get_description(conn: sqlite3.Connection, job_id: str) -> str | None:
    return jobs_repo.get_job_description(conn, job_id)


def update_status(
    conn: sqlite3.Connection,
    job_id: str,
    status: str,
    user_reject_reason: str | None = None,
) -> bool:
    updated = jobs_repo.set_user_status(conn, job_id, status, user_reject_reason=user_reject_reason)
    conn.commit()
    return updated > 0


def update_application_stage(
    conn: sqlite3.Connection,
    job_id: str,
    application_stage: str,
    company_reject_reason: object = _UNSET,
    application_email_url: object = _UNSET,
    applied_at: object = _UNSET,
    expected_salary: object = _UNSET,
    personal_notes: object = _UNSET,
    recruiter_contact: object = _UNSET,
    apply_url: object = _UNSET,
    work_type: object = _UNSET,
    follow_up_date: object = _UNSET,
    follow_up_contact: object = _UNSET,
    rejected_after_stage: object = _UNSET,
    interview_plan: object = _UNSET,
) -> dict | None:
    from job_filter.llm.application_tracker import build_gmail_search_url

    email_url_arg = application_email_url
    job_for_norm = None
    if email_url_arg is not _UNSET and isinstance(email_url_arg, str) and email_url_arg.strip():
        job_for_norm = jobs_repo.get_job(conn, job_id)
        email_url_arg = normalize_gmail_email_url(
            email_url_arg,
            company=(job_for_norm or {}).get("company"),
            title=(job_for_norm or {}).get("title"),
        )
        if email_url_arg:
            from job_filter.services.gmail_imap import (
                extract_gmail_thrid_decimal,
                resolve_gmail_urls_via_imap,
            )
            if extract_gmail_thrid_decimal(email_url_arg):
                imap_map = resolve_gmail_urls_via_imap([email_url_arg])
                email_url_arg = imap_map.get(email_url_arg, email_url_arg)
    if (email_url_arg is _UNSET or not email_url_arg) and (
        application_stage in ACTIVE_INTERVIEW_STAGES or application_stage == "offer"
    ):
        job = job_for_norm or jobs_repo.get_job(conn, job_id)
        if job and not job.get("application_email_url"):
            generated = build_gmail_search_url(job.get("company"), title=job.get("title"))
            if generated:
                email_url_arg = generated

    plan_json_arg: object = _UNSET
    if interview_plan is not _UNSET:
        if isinstance(interview_plan, list):
            plan_json_arg = json.dumps(interview_plan, ensure_ascii=False)
        else:
            plan_json_arg = None

    updated = jobs_repo.set_application_stage(
        conn,
        job_id=job_id,
        application_stage=application_stage,
        company_reject_reason=company_reject_reason,
        application_email_url=email_url_arg,
        applied_at=applied_at,
        expected_salary=expected_salary,
        personal_notes=personal_notes,
        recruiter_contact=recruiter_contact,
        apply_url=apply_url,
        work_type=work_type,
        follow_up_date=follow_up_date,
        follow_up_contact=follow_up_contact,
        rejected_after_stage=rejected_after_stage,
        interview_plan_json=plan_json_arg,
    )
    conn.commit()
    if updated <= 0:
        return None
    job = jobs_repo.get_job(conn, job_id)
    if job and job.get("application_stage_history_json"):
        try:
            job["application_stage_history"] = json.loads(job["application_stage_history_json"])
        except Exception:
            job["application_stage_history"] = []
    elif job:
        job["application_stage_history"] = []
    if job and job.get("interview_plan_json"):
        try:
            parsed_plan = json.loads(job["interview_plan_json"])
            job["interview_plan"] = parsed_plan if isinstance(parsed_plan, list) else []
        except Exception:
            job["interview_plan"] = []
    elif job:
        job["interview_plan"] = []
    return job


def create_manual_application(conn: sqlite3.Connection, data: dict) -> dict:
    """Создаёт ручной отклик во вкладке Applied."""
    job_id = f"manual-{uuid.uuid4().hex[:10]}"
    title = (data.get("title") or "").strip()
    company = (data.get("company") or "").strip() or "Unknown"
    url = (data.get("url") or "").strip() or None
    apply_url = (data.get("apply_url") or "").strip() or None
    site = (data.get("site") or "manual").strip().lower() or "manual"
    ats_domain = extract_root_domain(apply_url or url)

    record = {
        "job_id": job_id,
        "site": site,
        "title": title,
        "original_title": title,
        "company": company,
        "url": url,
        "apply_url": apply_url,
        "ats_domain": ats_domain,
        "work_type": (data.get("work_type") or "").strip().lower() or None,
        "applied_at": (data.get("applied_at") or "").strip() or None,
        "application_stage": data.get("application_stage") or "applied",
        "expected_salary": (data.get("expected_salary") or "").strip() or None,
        "company_reject_reason": (data.get("company_reject_reason") or "").strip() or None,
        "personal_notes": (data.get("personal_notes") or "").strip() or None,
        "recruiter_contact": (data.get("recruiter_contact") or "").strip() or None,
        "application_email_url": normalize_gmail_email_url(
            data.get("application_email_url"),
            company=company,
        ),
        "follow_up_date": (data.get("follow_up_date") or "").strip() or None,
        "follow_up_contact": (data.get("follow_up_contact") or "").strip() or None,
        "rejected_after_stage": (data.get("rejected_after_stage") or "").strip() or None,
        "interview_plan_json": json.dumps(data["interview_plan"], ensure_ascii=False)
        if isinstance(data.get("interview_plan"), list)
        else None,
    }
    created = jobs_repo.create_manual_application(conn, record)
    conn.commit()
    try:
        created["application_stage_history"] = json.loads(created.get("application_stage_history_json") or "[]")
    except Exception:
        created["application_stage_history"] = []
    created.pop("application_stage_history_json", None)
    try:
        created["interview_plan"] = json.loads(created.get("interview_plan_json") or "[]")
    except Exception:
        created["interview_plan"] = []
    created.pop("interview_plan_json", None)
    return created


def get_tracker_prompt(
    conn: sqlite3.Connection,
    skill_name: str = "@job-application-tracker",
) -> dict:
    from job_filter.llm.application_tracker import build_gemini_tracker_prompt

    applied_jobs = jobs_repo.list_applied_jobs(conn)
    prompt = build_gemini_tracker_prompt(applied_jobs, skill_name=skill_name)
    unique_companies = len({(j.get("company") or "").strip() for j in applied_jobs if j.get("company")})
    return {
        "applied_count": len(applied_jobs),
        "companies_count": unique_companies,
        "skill_name": skill_name,
        "prompt": prompt,
    }


def _is_gmail_search_url(url: str | None) -> bool:
    u = (url or "").strip().lower()
    return "mail.google.com" in u and "#search/" in u and "rfc822msgid" not in u


def _is_gmail_rfc822_url(url: str | None) -> bool:
    u = (url or "").strip().lower()
    return "mail.google.com" in u and "rfc822msgid" in u


def _pick_better_email_url(
    existing_url: str | None,
    incoming_url: str | None,
    *,
    allow_replace_exact: bool = False,
) -> object:
    """Выбирает, стоит ли обновить `application_email_url` новой ссылкой из трекера.

    - Никогда не затирает точную ссылку поисковым фолбэком `#search/...`.
    - Всегда заменяет пустое поле, поисковую ссылку `#search/...` или устаревший `#all/<hex>` на `rfc822msgid`.
    - При `allow_replace_exact=True` (переход на более высокий этап) обновляет точную ссылку на новую точную.
    """
    inc = (incoming_url or "").strip()
    if not inc:
        return _UNSET
    cur = (existing_url or "").strip()
    if cur == inc:
        return _UNSET
    inc_is_search = _is_gmail_search_url(inc)
    cur_is_search = _is_gmail_search_url(cur)

    if not cur:
        return inc
    if cur_is_search and not inc_is_search:
        return inc
    if not cur_is_search and inc_is_search:
        return _UNSET
    if _is_gmail_rfc822_url(inc) and not _is_gmail_rfc822_url(cur):
        return inc
    if allow_replace_exact and not inc_is_search:
        return inc
    return _UNSET


def _should_apply_tracker_stage(current_stage: str | None, incoming_stage: str) -> str:
    """Определяет, можно ли применить стадию из сверки с почтой поверх текущей стадии в БД.

    Возвращает:
      - 'upgrade': перевести на новую стадию (продвижение вперёд или новый отказ компании);
      - 'enrich_only': стадия та же — можно только дозаполнить пустые reason/email_url;
      - 'skip': откат назад запрещён (в БД уже более продвинутый этап, оффер или отказ).
    """
    from job_filter.llm.application_tracker import STAGE_PRIORITY

    cur = (current_stage or "applied").strip()
    inc = (incoming_stage or "applied").strip()
    if cur == "interview":
        cur = "hr_interview"
    if inc == "interview":
        inc = "hr_interview"

    if cur == inc:
        return "enrich_only"
    if cur == "offer":
        return "skip"
    if cur == "rejected_by_company":
        return "upgrade" if inc == "offer" else "skip"
    if inc == "rejected_by_company":
        return "upgrade"

    cur_prio = STAGE_PRIORITY.get(cur, 0)
    inc_prio = STAGE_PRIORITY.get(inc, 0)
    if inc_prio > cur_prio:
        return "upgrade"
    return "skip"


def sync_applied_tracker(
    conn: sqlite3.Connection,
    report_text: str | None = None,
    skill_name: str = "@job-application-tracker",
    apply_updates: bool = True,
) -> dict:
    from job_filter.llm.application_tracker import sync_tracker_with_llm

    applied_jobs = jobs_repo.list_applied_jobs(conn)
    non_applied_jobs = jobs_repo.list_non_applied_jobs_brief(conn)
    applied_by_id = {j["job_id"]: j for j in applied_jobs if j.get("job_id")}
    import inspect

    sync_kwargs: dict[str, Any] = {
        "applied_jobs": applied_jobs,
        "report_text": report_text,
        "skill_name": skill_name,
    }
    if "all_jobs" in inspect.signature(sync_tracker_with_llm).parameters:
        sync_kwargs["all_jobs"] = non_applied_jobs
    result = sync_tracker_with_llm(**sync_kwargs)
    updates = result.get("updates") or []
    discovered = result.get("discovered_applications") or []

    # Автоматически конвертируем любые устаревшие #all/<hex> / thread-f:<dec> ссылки в надёжный rfc822msgid через IMAP
    if updates or discovered:
        from job_filter.services.gmail_imap import (
            extract_gmail_thrid_decimal,
            resolve_gmail_urls_via_imap,
        )

        raw_urls_to_resolve = [
            u["email_url"]
            for u in (*updates, *discovered)
            if u.get("email_url") and extract_gmail_thrid_decimal(u["email_url"])
        ]
        if raw_urls_to_resolve:
            imap_resolved = resolve_gmail_urls_via_imap(raw_urls_to_resolve)
            for u in (*updates, *discovered):
                if u.get("email_url") in imap_resolved:
                    u["email_url"] = imap_resolved[u["email_url"]]

    updated_count = 0
    skipped_downgrade_count = 0
    if apply_updates and updates:
        for upd in updates:
            jid = upd.get("job_id")
            stage = upd.get("stage") or "applied"
            reason = upd.get("reason")
            email_url = upd.get("email_url")
            if not jid:
                continue

            existing_job = applied_by_id.get(jid)
            cur_stage = (existing_job or {}).get("application_stage") or "applied"
            existing_email = (
                normalize_gmail_email_url(
                    (existing_job or {}).get("application_email_url"),
                    company=(existing_job or {}).get("company"),
                    title=(existing_job or {}).get("title"),
                )
                or ""
            )
            email_url = normalize_gmail_email_url(
                email_url,
                company=(existing_job or {}).get("company"),
                title=(existing_job or {}).get("title"),
            )
            decision = _should_apply_tracker_stage(cur_stage, stage)

            if decision == "skip":
                skipped_downgrade_count += 1
                upd["skipped_downgrade"] = True
                # Даже без смены стадии заменяем пустую/поисковую (#search/) ссылку на точную
                email_arg = (
                    _pick_better_email_url(existing_email, email_url, allow_replace_exact=False)
                    if (email_url and not _is_gmail_search_url(email_url))
                    else _UNSET
                )
                if email_arg is not _UNSET:
                    updated_count += jobs_repo.set_application_stage(
                        conn,
                        job_id=jid,
                        application_stage=cur_stage,
                        company_reject_reason=_UNSET,
                        application_email_url=email_arg,
                    )
                    upd["email_url_upgraded"] = True
                continue

            if decision == "enrich_only":
                # Не перезаписываем существующие ручные заметки/причину, но поисковую ссылку #search/ заменяем на точную
                existing_reason = ((existing_job or {}).get("company_reject_reason") or "").strip()
                reason_arg = reason if (reason and not existing_reason) else _UNSET
                email_arg = _pick_better_email_url(existing_email, email_url, allow_replace_exact=False)
                if reason_arg is _UNSET and email_arg is _UNSET:
                    continue
                updated_count += jobs_repo.set_application_stage(
                    conn,
                    job_id=jid,
                    application_stage=cur_stage,
                    company_reject_reason=reason_arg,
                    application_email_url=email_arg,
                )
                continue

            email_arg = _pick_better_email_url(existing_email, email_url, allow_replace_exact=True)
            updated_count += jobs_repo.set_application_stage(
                conn,
                job_id=jid,
                application_stage=stage,
                company_reject_reason=reason if reason is not None else _UNSET,
                application_email_url=email_arg,
            )
        conn.commit()

    counts = {
        "confirmed": sum(1 for u in updates if u.get("stage") == "confirmed" and not u.get("skipped_downgrade")),
        "interview": sum(1 for u in updates if u.get("stage") in ACTIVE_INTERVIEW_STAGES and not u.get("skipped_downgrade")),
        "offer": sum(1 for u in updates if u.get("stage") == "offer" and not u.get("skipped_downgrade")),
        "rejected_by_company": sum(1 for u in updates if u.get("stage") == "rejected_by_company" and not u.get("skipped_downgrade")),
    }
    return {
        "summary": result.get("summary") or "",
        "used_llm": result.get("used_llm", False),
        "applied_total": len(applied_jobs),
        "matched_count": len(updates),
        "updated_count": updated_count,
        "skipped_downgrade_count": skipped_downgrade_count,
        "stage_counts": counts,
        "updates": updates,
        "discovered_applications": discovered,
        "discovered_count": len(discovered),
    }


def approve_discovered_applications(
    conn: sqlite3.Connection,
    items: list[dict],
) -> dict:
    """Создаёт или переводит в Applied подтверждённые пользователем отклики, найденные в почте.

    Сохраняет приоритеты стадий: если запись уже есть в Applied, более ранняя стадия
    не перебивает текущую (кроме `rejected_by_company`).
    """
    from job_filter.llm.application_tracker import (
        _extract_canonical_email_key,
        _find_matching_jobs_by_company_and_role,
        _role_tokens,
        normalize_stage,
    )

    if not items:
        return {
            "created_count": 0,
            "promoted_count": 0,
            "updated_count": 0,
            "skipped_count": 0,
            "jobs": [],
        }

    applied_jobs = jobs_repo.list_applied_jobs(conn)
    applied_by_email: dict[str, dict] = {}
    for j in applied_jobs:
        ekey = _extract_canonical_email_key(j.get("application_email_url"))
        if ekey:
            applied_by_email[ekey] = j

    created_count = 0
    promoted_count = 0
    updated_count = 0
    skipped_count = 0
    affected_jobs: list[dict] = []

    for raw in items:
        company = (raw.get("company") or "").strip()
        title = (raw.get("title") or "").strip()
        if not company or not title:
            skipped_count += 1
            continue

        stage = normalize_stage(raw.get("stage") or "confirmed")
        reason = (raw.get("reason") or "").strip() or None
        email_subject = (raw.get("email_subject") or "").strip() or None
        applied_at = (raw.get("applied_at") or "").strip() or None
        email_url = normalize_gmail_email_url(
            raw.get("email_url"),
            company=company,
            email_subject=email_subject,
            title=title,
        )
        existing_job_id = (raw.get("existing_job_id") or "").strip() or None

        # 1. Проверяем, нет ли уже этой записи в БД (по existing_job_id, email_url или company+role среди Applied)
        target_job: dict | None = None
        if existing_job_id:
            target_job = jobs_repo.get_job(conn, existing_job_id)

        if target_job is None and email_url:
            ekey = _extract_canonical_email_key(email_url)
            if ekey and ekey in applied_by_email:
                target_job = applied_by_email[ekey]

        if target_job is None:
            matches = _find_matching_jobs_by_company_and_role(company, title, email_subject, applied_jobs)
            title_tokens = _role_tokens(title)
            for m in matches:
                m_tokens = _role_tokens(m.get("title"))
                if not title_tokens or not m_tokens or (title_tokens & m_tokens):
                    target_job = m
                    break

        # 2. Если запись уже есть в Applied — применяем строгую защиту приоритета стадий
        if target_job is not None and (target_job.get("user_status") or "") == "applied":
            jid = target_job["job_id"]
            cur_stage = target_job.get("application_stage") or "applied"
            existing_email = (
                normalize_gmail_email_url(
                    target_job.get("application_email_url"),
                    company=target_job.get("company"),
                    title=target_job.get("title"),
                )
                or ""
            )
            decision = _should_apply_tracker_stage(cur_stage, stage)
            if decision == "skip":
                email_arg = (
                    _pick_better_email_url(existing_email, email_url, allow_replace_exact=False)
                    if (email_url and not _is_gmail_search_url(email_url))
                    else _UNSET
                )
                if email_arg is not _UNSET:
                    jobs_repo.set_application_stage(
                        conn,
                        job_id=jid,
                        application_stage=cur_stage,
                        company_reject_reason=_UNSET,
                        application_email_url=email_arg,
                    )
                    updated_count += 1
                    affected_jobs.append({"job_id": jid, "company": target_job.get("company"), "title": target_job.get("title"), "stage": cur_stage, "action": "updated"})
                else:
                    skipped_count += 1
                continue

            if decision == "enrich_only":
                existing_reason = (target_job.get("company_reject_reason") or "").strip()
                reason_arg = reason if (reason and not existing_reason) else _UNSET
                email_arg = _pick_better_email_url(existing_email, email_url, allow_replace_exact=False)
                if reason_arg is _UNSET and email_arg is _UNSET:
                    skipped_count += 1
                    continue
                jobs_repo.set_application_stage(
                    conn,
                    job_id=jid,
                    application_stage=cur_stage,
                    company_reject_reason=reason_arg,
                    application_email_url=email_arg,
                )
                updated_count += 1
                affected_jobs.append({"job_id": jid, "company": target_job.get("company"), "title": target_job.get("title"), "stage": cur_stage, "action": "updated"})
                continue

            email_arg = _pick_better_email_url(existing_email, email_url, allow_replace_exact=True)
            jobs_repo.set_application_stage(
                conn,
                job_id=jid,
                application_stage=stage,
                company_reject_reason=reason if reason is not None else _UNSET,
                application_email_url=email_arg,
            )
            updated_count += 1
            affected_jobs.append({"job_id": jid, "company": target_job.get("company"), "title": target_job.get("title"), "stage": stage, "action": "updated"})
            continue

        # 3. Если запись есть в БД со статусом new/saved/hidden/rejected — переводим в Applied
        if target_job is not None:
            jid = target_job["job_id"]
            jobs_repo.set_application_stage(
                conn,
                job_id=jid,
                application_stage=stage,
                company_reject_reason=reason if reason is not None else _UNSET,
                application_email_url=email_url if email_url is not None else _UNSET,
                applied_at=applied_at if applied_at is not None else _UNSET,
            )
            promoted_count += 1
            refreshed = jobs_repo.get_job(conn, jid)
            if refreshed:
                applied_jobs.append(refreshed)
                ekey = _extract_canonical_email_key(refreshed.get("application_email_url"))
                if ekey:
                    applied_by_email[ekey] = refreshed
            affected_jobs.append({"job_id": jid, "company": target_job.get("company"), "title": target_job.get("title"), "stage": stage, "action": "promoted"})
            continue

        # 4. Новая запись, которой нет в базе — создаём с site='gmail'
        job_id = f"gmail-{uuid.uuid4().hex[:10]}"
        record = {
            "job_id": job_id,
            "site": "gmail",
            "title": title,
            "original_title": title,
            "company": company,
            "applied_at": applied_at,
            "application_stage": stage,
            "company_reject_reason": reason,
            "application_email_url": email_url,
            "rejected_after_stage": "applied" if stage == "rejected_by_company" else None,
        }
        created = jobs_repo.create_manual_application(conn, record)
        applied_jobs.append(created)
        ekey = _extract_canonical_email_key(created.get("application_email_url"))
        if ekey:
            applied_by_email[ekey] = created
        created_count += 1
        affected_jobs.append({"job_id": job_id, "company": company, "title": title, "stage": stage, "action": "created"})

    conn.commit()
    return {
        "created_count": created_count,
        "promoted_count": promoted_count,
        "updated_count": updated_count,
        "skipped_count": skipped_count,
        "jobs": affected_jobs,
    }


def get_gmail_imap_status() -> dict:
    from job_filter.services.gmail_imap import mask_email

    email_addr, app_pw = config.get_gmail_imap_credentials()
    configured = bool(email_addr and app_pw)
    return {
        "configured": configured,
        "email_masked": mask_email(email_addr) if configured else None,
        "default_days": config.GMAIL_IMAP_DAYS,
    }


def sync_applied_tracker_from_gmail(
    conn: sqlite3.Connection,
    *,
    days: int | None = None,
    apply_updates: bool = True,
) -> dict:
    from job_filter.services.gmail_imap import (
        fetch_recent_gmail_messages,
        filter_relevant_messages,
        format_messages_as_report,
    )

    lookback_days = max(1, min(180, int(days or config.GMAIL_IMAP_DAYS)))
    applied_jobs = jobs_repo.list_applied_jobs(conn)

    messages = fetch_recent_gmail_messages(days=lookback_days)
    relevant = filter_relevant_messages(messages, applied_jobs)

    if not relevant:
        return {
            "summary": f"Проверено писем за {lookback_days} дн.: {len(messages)}. Релевантных писем по откликам не найдено.",
            "used_llm": False,
            "applied_total": len(applied_jobs),
            "matched_count": 0,
            "updated_count": 0,
            "skipped_downgrade_count": 0,
            "stage_counts": {"confirmed": 0, "interview": 0, "offer": 0, "rejected_by_company": 0},
            "updates": [],
            "discovered_applications": [],
            "discovered_count": 0,
            "emails_scanned": len(messages),
            "emails_matched_filter": 0,
            "source": "gmail_imap",
            "days": lookback_days,
        }

    report_text = format_messages_as_report(relevant)
    res = sync_applied_tracker(
        conn,
        report_text=report_text,
        apply_updates=apply_updates,
    )
    res["emails_scanned"] = len(messages)
    res["emails_matched_filter"] = len(relevant)
    res["source"] = "gmail_imap"
    res["days"] = lookback_days
    return res


def get_user_rejections(conn: sqlite3.Connection) -> list[dict]:
    return jobs_repo.get_user_rejected_jobs(conn)


def record_opened(conn: sqlite3.Connection, job_id: str) -> dict | None:
    job = jobs_repo.get_job(conn, job_id)
    if not job:
        return None
    apply_url = job.get("apply_url")
    ats_domain = job.get("ats_domain") or extract_root_domain(apply_url)
    return last_opened_tracker.record(
        job_id=job["job_id"],
        title=job.get("title"),
        company=job.get("company"),
        url=job.get("url"),
        apply_url=apply_url,
        ats_domain=ats_domain,
    )


def _extract_date_str(ts: str | None) -> str | None:
    """Извлекает дату YYYY-MM-DD из ISO/SQLite строки времени."""
    if not ts or not isinstance(ts, str):
        return None
    s = ts.strip()
    if len(s) >= 10 and s[4] == "-" and s[7] == "-":
        candidate = s[:10]
        if candidate[:4].isdigit() and candidate[5:7].isdigit() and candidate[8:10].isdigit():
            return candidate
    return None


def _pct(part: int, total: int) -> float:
    if total <= 0:
        return 0.0
    return round((part / total) * 100.0, 1)


def categorize_company_reject_reason(reason: str | None) -> str:
    """Группирует произвольный текст причины отказа компании в смысловую категорию."""
    raw = (reason or "").strip()
    if not raw:
        return "generic_template"
    s = raw.lower()

    # Явные конкретные причины проверяем первыми (приоритет выше шаблонных слов)
    if any(k in s for k in (
        "отказался сам", "отказался от дальнейш", "сам отказался", "withdrew", "declined by me",
    )):
        return "self_withdrew"

    if any(k in s for k in (
        "вакансия закрыта", "вакансия уже закрыта", "вакансия уже была закрыта",
        "позиция была закрыта", "позиция закрыта", "найм по позиции прекращ",
        "приостановлен", "заморожен", "position closed", "role closed", "on hold",
        "cancelled", "canceled", "filled",
    )):
        return "role_closed"

    if any(k in s for k in (
        "английск", "fluent", "english", "немецк", "german", "french", "spanish", "язык", "language",
    )):
        return "language"

    if any(k in s for k in (
        "географ", "релокац", "территории", "локац", "украин", "грузи", "армени",
        "белград", "болгари", "кипр", "us only", "uk only", "eu only", "work authorization",
        "visa", "sponsorship", "relocation", "timezone", "on-site", "onsite",
    )):
        return "location_geo"

    if any(k in s for k in (
        "так и не ответил", "не перезвонил", "пропали", "ghost", "два раза напоминал",
    )):
        return "ghosted_after_stage"

    if any(k in s for k in (
        "зарплат", "компенсац", "бюджет", "вилка", "salary", "budget", "compensation", "rate",
    )):
        return "salary_terms"

    if any(k in s for k in (
        "стек", "навык", "опыт", "clickhouse", "mongodb", "spring", "java", "python",
        "дата-инженер", "квалификац", "техническ", "специфич", "профиль",
        "skills", "experience", "stack", "qualifications", "background", "technical",
    )):
        return "skills_mismatch"

    if any(k in s for k in (
        "конкуренц", "большой поток", "большой объем", "большое кол-во", "много кандидатов",
        "сильный пул", "пула заявок", "выбраны другие", "выбран другой", "выбор другого",
        "выбор кандидатов", "продвинуты другие", "отобрал других", "других кандидатов",
        "другие кандидаты", "more closely", "other candidates", "high volume", "competitive",
    )):
        return "competition"

    # Списки из 5+ компаний через запятую (массовый импорт шаблонных отказов)
    if raw.count(",") >= 5:
        return "generic_template"

    if any(k in s for k in (
        "стандартный шаблон", "без указания причины", "не указана", "автоматический отказ",
        "refused", "archived", "не было с hr", "не было интервью", "к расмотру не берут",
        "к рассмотрению не берут", "standard template", "generic", "no reason", "стандартный отказ",
    )):
        return "generic_template"

    return "other"


def categorize_user_reject_reason(reason: str | None) -> str:
    """Группирует пользовательские причины отклонения вакансий (Not a fit)."""
    raw = (reason or "").strip()
    if not raw:
        return "no_reason"
    s = raw.lower()
    if any(k in s for k in ("локац", "гражданств", "стран", "сша", "командировк", "гео", "location", "visa")):
        return "location"
    if any(k in s for k in ("грейд", "менеджмент", "senior", "junior", "staff", "lead", "level")):
        return "seniority"
    if any(k in s for k in ("стек", "опыт", "навык", "stack", "skills")):
        return "stack"
    if any(k in s for k in ("английск", "язык", "english", "language")):
        return "language"
    if any(k in s for k in ("компенсац", "зарплат", "условия", "гибрид", "офис", "salary", "hybrid")):
        return "compensation_terms"
    if any(k in s for k in ("сфера", "компан", "отрасл", "industry", "domain")):
        return "domain_company"
    if any(k in s for k in ("не доступна", "закрыта", "expired", "closed")):
        return "unavailable"
    if any(k in s for k in ("форма", "ошибк", "заполн", "broken form", "form error")):
        return "broken_form"
    if "no details" in s or "без указания" in s:
        return "no_reason"
    return "other"


def get_analytics(conn: sqlite3.Connection, days: int = 0) -> dict:
    """Агрегирует статистику, воронку откликов, динамику по дням и разбивку по источникам."""
    rows = jobs_repo.list_all(conn, include_description=False)

    top_thr = config.TOP_SCORE_THRESHOLD
    good_thr = config.GOOD_SCORE_THRESHOLD
    fair_thr = config.FAIR_SCORE_THRESHOLD

    today_dt = datetime.now(timezone.utc).date()
    cutoff_date: str | None = None
    if days and days > 0:
        cutoff_date = (today_dt - timedelta(days=days - 1)).isoformat()

    summary = {
        "total_processed": 0,
        "matched_actionable": 0,
        "top_match": 0,
        "good_match": 0,
        "fair_match": 0,
        "pending_llm": 0,
        "rejected_auto": 0,
        "rejected_user": 0,
        "applied_total": 0,
        "applied_waiting": 0,
        "applied_confirmed": 0,
        "applied_interview": 0,
        "applied_offer": 0,
        "applied_no_response": 0,
        "applied_rejected": 0,
        "applied_with_response": 0,
    }

    stage_keys = (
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
    application_stages = {k: 0 for k in stage_keys}

    # Таймлайн: date -> {processed, matched, applied, confirmed, interview, offer, rejected_by_company}
    timeline_map: dict[str, dict[str, int]] = {}
    if cutoff_date and days <= 90:
        for offset in range(days):
            d_str = (today_dt - timedelta(days=days - 1 - offset)).isoformat()
            timeline_map[d_str] = {
                "processed": 0,
                "matched": 0,
                "applied": 0,
                "confirmed": 0,
                "interview": 0,
                "offer": 0,
                "rejected_by_company": 0,
            }

    def ensure_day(d_str: str) -> dict[str, int]:
        if d_str not in timeline_map:
            timeline_map[d_str] = {
                "processed": 0,
                "matched": 0,
                "applied": 0,
                "confirmed": 0,
                "interview": 0,
                "offer": 0,
                "rejected_by_company": 0,
            }
        return timeline_map[d_str]

    by_source_map: dict[str, dict[str, int]] = {}

    def ensure_source(site_name: str) -> dict[str, int]:
        if site_name not in by_source_map:
            by_source_map[site_name] = {
                "processed": 0,
                "matched": 0,
                "applied": 0,
                "waiting": 0,
                "confirmed": 0,
                "interview": 0,
                "offer": 0,
                "no_response": 0,
                "rejected_by_company": 0,
            }
        return by_source_map[site_name]

    auto_reject_counter: Counter[str] = Counter()
    user_reject_counter: Counter[str] = Counter()
    company_reject_counter: Counter[str] = Counter()
    company_reject_examples: dict[str, list[dict[str, str]]] = {}
    rejected_after_stage_counter: Counter[str] = Counter()

    # Аналитика навыков (LLM resume_fit + детерминированный скорер)
    enriched_jobs_count = 0
    llm_skills_jobs = 0
    scorer_skills_jobs = 0
    llm_missing_counter: Counter[str] = Counter()
    llm_matched_counter: Counter[str] = Counter()
    scorer_missing_counter: Counter[str] = Counter()
    scorer_matched_counter: Counter[str] = Counter()
    skill_label_variants: dict[str, Counter[str]] = {}

    def _record_skill_list(
        items: Any,
        counter: Counter[str],
    ) -> bool:
        if not isinstance(items, list):
            return False
        seen: set[str] = set()
        for raw_item in items:
            if not isinstance(raw_item, str):
                continue
            cleaned = raw_item.strip()
            if not cleaned:
                continue
            key = cleaned.lower()
            if key in seen:
                continue
            seen.add(key)
            counter[key] += 1
            skill_label_variants.setdefault(key, Counter())[cleaned] += 1
        return bool(seen)

    def _format_skill_items(counter: Counter[str], total_jobs: int, limit: int = 20) -> list[dict[str, Any]]:
        result: list[dict[str, Any]] = []
        for key, cnt in counter.most_common(limit):
            variants = skill_label_variants.get(key)
            label = variants.most_common(1)[0][0] if variants else key
            result.append({
                "skill": label,
                "count": cnt,
                "pct": _pct(cnt, total_jobs),
            })
        return result

    for r in rows:
        u_status = r.get("user_status") or "new"
        score = r.get("score")
        matched_flag = r.get("matched")
        has_desc = bool(r.get("has_description"))
        reject_reason = r.get("reject_reason")
        site = (r.get("site") or "linkedin").strip().lower() or "linkedin"

        proc_date = _extract_date_str(r.get("processed_at"))
        app_date = (
            _extract_date_str(r.get("applied_at"))
            or _extract_date_str(r.get("application_updated_at"))
            or proc_date
        )
        upd_date = _extract_date_str(r.get("application_updated_at")) or app_date

        in_proc_window = cutoff_date is None or (proc_date is not None and proc_date >= cutoff_date)
        in_app_window = cutoff_date is None or (app_date is not None and app_date >= cutoff_date)

        is_user_rejected = u_status in ("hidden", "rejected")
        is_matched_quality = (
            u_status in ("applied", "saved")
            or (matched_flag == 1 and score is not None and score >= fair_thr)
        )

        if in_proc_window:
            summary["total_processed"] += 1
            src = ensure_source(site)
            src["processed"] += 1
            if is_matched_quality:
                summary["matched_actionable"] += 1
                src["matched"] += 1

            if proc_date:
                day_bucket = ensure_day(proc_date)
                day_bucket["processed"] += 1
                if is_matched_quality:
                    day_bucket["matched"] += 1

            enrichment_raw = r.get("enrichment_json")
            if enrichment_raw:
                try:
                    enrichment_obj = json.loads(enrichment_raw) if isinstance(enrichment_raw, str) else enrichment_raw
                except Exception:
                    enrichment_obj = None
                if isinstance(enrichment_obj, dict):
                    enriched_jobs_count += 1
                    rf = enrichment_obj.get("resume_fit")
                    if isinstance(rf, dict):
                        has_llm_m = _record_skill_list(rf.get("matched_required"), llm_matched_counter)
                        has_llm_miss = _record_skill_list(rf.get("missing_required"), llm_missing_counter)
                        if has_llm_m or has_llm_miss or rf.get("score") is not None:
                            llm_skills_jobs += 1

            score_details_raw = r.get("score_details_json")
            if score_details_raw:
                try:
                    sd_obj = json.loads(score_details_raw) if isinstance(score_details_raw, str) else score_details_raw
                except Exception:
                    sd_obj = None
                if isinstance(sd_obj, dict):
                    has_sc_m = _record_skill_list(sd_obj.get("matched_skills"), scorer_matched_counter)
                    has_sc_miss = _record_skill_list(sd_obj.get("missing_skills"), scorer_missing_counter)
                    if has_sc_m or has_sc_miss:
                        scorer_skills_jobs += 1

            if u_status == "applied":
                pass
            elif u_status == "saved":
                if score is not None and score >= top_thr:
                    summary["top_match"] += 1
                elif score is not None and score >= good_thr:
                    summary["good_match"] += 1
                else:
                    summary["fair_match"] += 1
            elif is_user_rejected:
                summary["rejected_user"] += 1
                u_cat = categorize_user_reject_reason(r.get("user_reject_reason"))
                user_reject_counter[u_cat] += 1
            elif score is not None:
                if matched_flag == 1 and score >= top_thr:
                    summary["top_match"] += 1
                elif matched_flag == 1 and good_thr <= score < top_thr:
                    summary["good_match"] += 1
                elif matched_flag == 1 and fair_thr <= score < good_thr:
                    summary["fair_match"] += 1
                else:
                    summary["rejected_auto"] += 1
                    cat, _ = parse_auto_reject(reject_reason, score)
                    auto_reject_counter[cat] += 1
            elif has_desc and not reject_reason:
                summary["pending_llm"] += 1
            else:
                summary["rejected_auto"] += 1
                cat, _ = parse_auto_reject(reject_reason, score)
                auto_reject_counter[cat] += 1

        if u_status == "applied" and in_app_window:
            stage = (r.get("application_stage") or "applied").strip()
            if stage not in application_stages:
                stage = "applied"
            application_stages[stage] += 1
            summary["applied_total"] += 1

            src = ensure_source(site)
            src["applied"] += 1

            if app_date:
                ensure_day(app_date)["applied"] += 1

            outcome_date = upd_date or app_date
            if stage == "confirmed":
                summary["applied_confirmed"] += 1
                summary["applied_with_response"] += 1
                src["confirmed"] += 1
                if outcome_date and (cutoff_date is None or outcome_date >= cutoff_date):
                    ensure_day(outcome_date)["confirmed"] += 1
            elif stage in ACTIVE_INTERVIEW_STAGES:
                summary["applied_interview"] += 1
                summary["applied_with_response"] += 1
                src["interview"] += 1
                if outcome_date and (cutoff_date is None or outcome_date >= cutoff_date):
                    ensure_day(outcome_date)["interview"] += 1
            elif stage == "offer":
                summary["applied_offer"] += 1
                summary["applied_with_response"] += 1
                src["offer"] += 1
                if outcome_date and (cutoff_date is None or outcome_date >= cutoff_date):
                    ensure_day(outcome_date)["offer"] += 1
            elif stage == "no_response":
                summary["applied_no_response"] += 1
                src["no_response"] += 1
            elif stage == "rejected_by_company":
                summary["applied_rejected"] += 1
                summary["applied_with_response"] += 1
                src["rejected_by_company"] += 1
                c_reason = (r.get("company_reject_reason") or "").strip()
                c_cat = categorize_company_reject_reason(c_reason)
                company_reject_counter[c_cat] += 1
                ras = (r.get("rejected_after_stage") or "").strip()
                if not ras:
                    ras = jobs_repo._infer_rejected_after_stage(
                        None,
                        r.get("application_stage_history_json"),
                        r.get("interview_plan_json"),
                    )
                if ras == "interview":
                    ras = "hr_interview"
                rejected_after_stage_counter[ras] += 1
                ex_list = company_reject_examples.setdefault(c_cat, [])
                if len(ex_list) < 12:
                    # Для массовых списков компаний не дублируем длинную строку всех компаний
                    short_reason = c_reason
                    if c_cat == "generic_template" and c_reason.count(",") >= 5:
                        short_reason = ""
                    elif len(short_reason) > 180:
                        short_reason = short_reason[:177] + "..."
                    ex_list.append({
                        "company": (r.get("company") or "Unknown").strip(),
                        "title": (r.get("title") or "").strip(),
                        "reason": short_reason,
                    })
                if outcome_date and (cutoff_date is None or outcome_date >= cutoff_date):
                    ensure_day(outcome_date)["rejected_by_company"] += 1
            else:
                summary["applied_waiting"] += 1
                src["waiting"] += 1

    applied_total = summary["applied_total"]
    total_proc = summary["total_processed"]

    rates = {
        "match_rate": _pct(summary["matched_actionable"], total_proc),
        "apply_rate": _pct(applied_total, total_proc),
        "response_rate": _pct(summary["applied_with_response"], applied_total),
        "confirmed_rate": _pct(summary["applied_confirmed"], applied_total),
        "interview_rate": _pct(summary["applied_interview"] + summary["applied_offer"], applied_total),
        "offer_rate": _pct(summary["applied_offer"], applied_total),
        "rejection_rate": _pct(summary["applied_rejected"], applied_total),
    }

    funnel = [
        {"key": "processed", "count": total_proc, "pct_of_processed": 100.0 if total_proc > 0 else 0.0},
        {"key": "matched", "count": summary["matched_actionable"], "pct_of_processed": _pct(summary["matched_actionable"], total_proc)},
        {"key": "applied", "count": applied_total, "pct_of_processed": _pct(applied_total, total_proc)},
        {
            "key": "any_response",
            "count": summary["applied_with_response"],
            "pct_of_applied": _pct(summary["applied_with_response"], applied_total),
        },
        {
            "key": "confirmed_plus",
            "count": summary["applied_confirmed"] + summary["applied_interview"] + summary["applied_offer"],
            "pct_of_applied": _pct(
                summary["applied_confirmed"] + summary["applied_interview"] + summary["applied_offer"],
                applied_total,
            ),
        },
        {
            "key": "interview_plus",
            "count": summary["applied_interview"] + summary["applied_offer"],
            "pct_of_applied": _pct(summary["applied_interview"] + summary["applied_offer"], applied_total),
        },
        {
            "key": "offer",
            "count": summary["applied_offer"],
            "pct_of_applied": _pct(summary["applied_offer"], applied_total),
        },
    ]

    timeline = [
        {"date": d, **timeline_map[d]}
        for d in sorted(timeline_map.keys())
    ]

    by_source = []
    for site_name, vals in sorted(
        by_source_map.items(),
        key=lambda kv: (kv[1]["applied"], kv[1]["processed"]),
        reverse=True,
    ):
        resp_cnt = vals["confirmed"] + vals["interview"] + vals["offer"] + vals["rejected_by_company"]
        by_source.append({
            "site": site_name,
            **vals,
            "response_rate": _pct(resp_cnt, vals["applied"]),
        })

    auto_reject_reasons = [
        {"category": cat, "count": cnt, "pct": _pct(cnt, summary["rejected_auto"])}
        for cat, cnt in auto_reject_counter.most_common(8)
    ]

    user_reject_reasons = [
        {"category": cat, "count": cnt, "pct": _pct(cnt, summary["rejected_user"])}
        for cat, cnt in user_reject_counter.most_common(8)
    ]

    company_reject_reasons = [
        {
            "category": cat,
            "count": cnt,
            "pct": _pct(cnt, summary["applied_rejected"]),
            "examples": company_reject_examples.get(cat, []),
        }
        for cat, cnt in company_reject_counter.most_common()
    ]

    generic_cnt = company_reject_counter.get("generic_template", 0)
    specific_cnt = max(0, summary["applied_rejected"] - generic_cnt)
    company_reject_summary = {
        "total": summary["applied_rejected"],
        "specific_count": specific_cnt,
        "specific_pct": _pct(specific_cnt, summary["applied_rejected"]),
        "generic_count": generic_cnt,
        "generic_pct": _pct(generic_cnt, summary["applied_rejected"]),
    }

    rejected_after_stages = [
        {"stage": st, "count": cnt, "pct": _pct(cnt, summary["applied_rejected"])}
        for st, cnt in rejected_after_stage_counter.most_common()
    ]

    skills_analytics = {
        "enriched_jobs": enriched_jobs_count,
        "llm": {
            "jobs_count": llm_skills_jobs,
            "missing": _format_skill_items(llm_missing_counter, llm_skills_jobs),
            "matched": _format_skill_items(llm_matched_counter, llm_skills_jobs),
        },
        "scorer": {
            "jobs_count": scorer_skills_jobs,
            "missing": _format_skill_items(scorer_missing_counter, scorer_skills_jobs),
            "matched": _format_skill_items(scorer_matched_counter, scorer_skills_jobs),
        },
    }

    return {
        "days": days,
        "cutoff_date": cutoff_date,
        "summary": summary,
        "rates": rates,
        "application_stages": application_stages,
        "funnel": funnel,
        "timeline": timeline,
        "by_source": by_source,
        "auto_reject_reasons": auto_reject_reasons,
        "user_reject_reasons": user_reject_reasons,
        "company_reject_reasons": company_reject_reasons,
        "company_reject_summary": company_reject_summary,
        "rejected_after_stages": rejected_after_stages,
        "skills_analytics": skills_analytics,
    }

