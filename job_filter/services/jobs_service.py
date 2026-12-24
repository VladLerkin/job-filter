"""Сервис работы со списком вакансий: фильтрация по вкладкам, статусы, стадии откликов и ATS-метки."""
import json
import logging
import sqlite3
import uuid

from job_filter import config
from job_filter.repositories import blacklist_repo, jobs_repo
from job_filter.repositories.jobs_repo import _UNSET
from job_filter.services.blacklist_service import last_opened_tracker
from job_filter.tracker.gmail_urls import normalize_gmail_email_url
from job_filter.tracker.matching import ACTIVE_INTERVIEW_STAGES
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


# Обратная совместимость импортов (перенесено в analytics_service и tracker_service)
from job_filter.services.analytics_service import (  # noqa: E402, F401
    categorize_company_reject_reason,
    categorize_user_reject_reason,
    get_analytics,
)
from job_filter.services.tracker_service import (  # noqa: E402, F401
    approve_discovered_applications,
    get_gmail_imap_status,
    get_tracker_prompt,
    sync_applied_tracker,
    sync_applied_tracker_from_gmail,
)
