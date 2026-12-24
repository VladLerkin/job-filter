"""Сервис синхронизации статусов откликов (трекер и Gmail IMAP)."""
import logging
import sqlite3
from typing import Any
import uuid

from job_filter import config
from job_filter.repositories import jobs_repo
from job_filter.repositories.jobs_repo import _UNSET
from job_filter.tracker.gmail_urls import normalize_gmail_email_url
from job_filter.tracker.matching import ACTIVE_INTERVIEW_STAGES, STAGE_PRIORITY

logger = logging.getLogger(__name__)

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
