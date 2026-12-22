"""SQL-доступ к вакансиям (таблица processed_jobs)."""
import json
import sqlite3
from datetime import datetime, timezone
from typing import Any

_UNSET = object()

_JOB_COLUMNS = (
    "job_id", "site", "location", "is_remote", "title", "original_title", "company", "url", "date_posted",
    "seniority_level", "employment_type", "job_function", "industry", "salary",
    "description", "matched", "reject_reason", "processed_at",
    "enrichment_json", "score", "tier", "score_details_json", "user_status",
    "apply_url", "ats_domain", "user_reject_reason",
    "application_stage", "company_reject_reason", "application_email_url", "application_updated_at",
    "applied_at", "expected_salary", "personal_notes", "recruiter_contact",
    "work_type", "application_stage_history_json",
    "follow_up_date", "follow_up_contact", "rejected_after_stage", "interview_plan_json",
)


def _append_stage_history(
    existing_json: str | None,
    stage: str,
    timestamp_iso: str,
    note: str | None = None,
) -> str:
    """Добавляет запись в историю смены стадий, если стадия изменилась или история пуста."""
    history: list[dict[str, Any]] = []
    if existing_json:
        try:
            parsed = json.loads(existing_json)
            if isinstance(parsed, list):
                history = [item for item in parsed if isinstance(item, dict)]
        except Exception:
            history = []

    clean_note = (note or "").strip() or None
    if not history or history[-1].get("stage") != stage:
        entry: dict[str, Any] = {"stage": stage, "at": timestamp_iso}
        if clean_note:
            entry["note"] = clean_note
        history.append(entry)
    elif clean_note and history[-1].get("note") != clean_note:
        history[-1]["note"] = clean_note

    return json.dumps(history, ensure_ascii=False)


def get_processed_ids(conn: sqlite3.Connection) -> set[str]:
    return {row[0] for row in conn.execute("SELECT job_id FROM processed_jobs")}


def get_processed_title_company_keys(conn: sqlite3.Connection) -> set[str]:
    """Возвращает множество нормализованных ключей 'title::company' всех уже сохранённых вакансий для кросс-борд дедупликации."""
    rows = conn.execute(
        "SELECT lower(trim(COALESCE(title, ''))) || '::' || lower(trim(COALESCE(company, ''))) "
        "FROM processed_jobs WHERE title IS NOT NULL AND company IS NOT NULL"
    ).fetchall()
    return {r[0] for r in rows if r[0] and r[0] != "::"}


def list_dedup_records(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """Возвращает поля всех не-дубликатных записей для построения многоуровневого индекса дедупликации."""
    rows = conn.execute(
        """
        SELECT job_id, title, original_title, company, apply_url, description
        FROM processed_jobs
        WHERE reject_reason IS NULL OR reject_reason NOT LIKE 'duplicate_of:%'
        """
    ).fetchall()
    return [dict(r) for r in rows]


def get_app_metadata_json(conn: sqlite3.Connection, key: str) -> dict | None:
    row = conn.execute("SELECT value FROM app_metadata WHERE key = ?", (key,)).fetchone()
    if not row or not row[0]:
        return None
    try:
        data = json.loads(row[0])
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def set_app_metadata_json(conn: sqlite3.Connection, key: str, data: dict) -> None:
    conn.execute(
        "INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)",
        (key, json.dumps(data, ensure_ascii=False)),
    )
    conn.commit()


def get_last_processed_at_by_site(conn: sqlite3.Connection) -> dict[str, str]:
    """Возвращает максимальный processed_at по каждому источнику из processed_jobs (для первичной инициализации)."""
    rows = conn.execute(
        """
        SELECT lower(trim(COALESCE(site, 'linkedin'))) AS s, MAX(processed_at) AS max_ts
        FROM processed_jobs
        WHERE processed_at IS NOT NULL AND processed_at != ''
        GROUP BY s
        """
    ).fetchall()
    return {r["s"]: r["max_ts"] for r in rows if r["s"] and r["max_ts"]}


def get_job(conn: sqlite3.Connection, job_id: str) -> dict | None:
    row = conn.execute("SELECT * FROM processed_jobs WHERE job_id = ?", (job_id,)).fetchone()
    return dict(row) if row else None


def replace_job(conn: sqlite3.Connection, record: dict[str, Any]) -> None:
    """INSERT OR REPLACE полной записи вакансии. Отсутствующие поля записываются как NULL."""
    record = {**record, "processed_at": record.get("processed_at") or datetime.now(timezone.utc).isoformat()}
    cols = ", ".join(_JOB_COLUMNS)
    placeholders = ", ".join("?" for _ in _JOB_COLUMNS)
    conn.execute(
        f"INSERT OR REPLACE INTO processed_jobs ({cols}) VALUES ({placeholders})",
        tuple(record.get(c) for c in _JOB_COLUMNS),
    )


def update_enrichment_and_score(
    conn: sqlite3.Connection,
    job_id: str,
    enrichment_json: str,
    score: int,
    tier: str,
    score_details_json: str,
    matched: int,
    reject_reason: str | None,
) -> None:
    conn.execute(
        """
        UPDATE processed_jobs
        SET enrichment_json = ?,
            score = ?,
            tier = ?,
            score_details_json = ?,
            matched = ?,
            reject_reason = ?
        WHERE job_id = ?
        """,
        (enrichment_json, score, tier, score_details_json, matched, reject_reason, job_id),
    )


def set_user_status(
    conn: sqlite3.Connection,
    job_id: str,
    user_status: str,
    user_reject_reason: str | None = None,
) -> int:
    if user_reject_reason is not None or user_status == "rejected":
        cur = conn.execute(
            "UPDATE processed_jobs SET user_status = ?, user_reject_reason = ? WHERE job_id = ?",
            (user_status, user_reject_reason, job_id),
        )
    elif user_status == "applied":
        now_iso = datetime.now(timezone.utc).isoformat()
        existing = conn.execute(
            "SELECT application_stage, application_stage_history_json FROM processed_jobs WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        if not existing:
            return 0
        stage_val = existing["application_stage"] or "applied"
        history_json = _append_stage_history(existing["application_stage_history_json"], stage_val, now_iso)
        cur = conn.execute(
            """
            UPDATE processed_jobs
            SET user_status = ?,
                application_stage = COALESCE(application_stage, 'applied'),
                applied_at = COALESCE(applied_at, ?),
                application_updated_at = COALESCE(application_updated_at, ?),
                application_stage_history_json = ?
            WHERE job_id = ?
            """,
            (user_status, now_iso, now_iso, history_json, job_id),
        )
    elif user_status in ("new", "saved"):
        cur = conn.execute(
            """
            UPDATE processed_jobs
            SET user_status = ?,
                user_reject_reason = NULL,
                application_stage = CASE WHEN ? = 'new' THEN NULL ELSE application_stage END,
                company_reject_reason = CASE WHEN ? = 'new' THEN NULL ELSE company_reject_reason END,
                application_email_url = CASE WHEN ? = 'new' THEN NULL ELSE application_email_url END,
                application_updated_at = CASE WHEN ? = 'new' THEN NULL ELSE application_updated_at END
            WHERE job_id = ?
            """,
            (user_status, user_status, user_status, user_status, user_status, job_id),
        )
    else:
        cur = conn.execute(
            "UPDATE processed_jobs SET user_status = ? WHERE job_id = ?",
            (user_status, job_id),
        )
    return cur.rowcount


def _infer_rejected_after_stage(
    prev_stage: str | None,
    existing_history_json: str | None,
    interview_plan_json: str | None,
) -> str:
    """Автоматически определяет этап, после которого пришёл отказ."""
    plan: list[dict[str, Any]] = []
    if interview_plan_json:
        try:
            parsed = json.loads(interview_plan_json)
            if isinstance(parsed, list):
                plan = [s for s in parsed if isinstance(s, dict)]
        except Exception:
            plan = []

    # 1. Если в плане этапов явно отмечен проваленный этап (status == 'failed') — он самый точный
    failed_steps = [s for s in plan if s.get("status") == "failed" and s.get("stage")]
    if failed_steps:
        return str(failed_steps[-1]["stage"])

    # 2. Если предыдущая стадия не отказ и не no_response — берём её (кандидат был именно на этом этапе)
    if prev_stage and prev_stage not in ("rejected_by_company", "no_response"):
        return prev_stage

    # 3. Если в плане есть этап в ожидании ответа — отказ пришёл именно после него
    awaiting_steps = [s for s in plan if s.get("status") == "awaiting_feedback" and s.get("stage")]
    if awaiting_steps:
        return str(awaiting_steps[-1]["stage"])

    # 4. Если в плане есть пройденные этапы — берём последний пройденный
    passed_steps = [s for s in plan if s.get("status") == "passed" and s.get("stage")]
    if passed_steps:
        return str(passed_steps[-1]["stage"])

    # 4. Ищем в истории переходов последнюю не-отказную стадию
    if existing_history_json:
        try:
            hist = json.loads(existing_history_json)
            if isinstance(hist, list):
                for item in reversed(hist):
                    st = item.get("stage") if isinstance(item, dict) else None
                    if st and st not in ("rejected_by_company", "no_response"):
                        return str(st)
        except Exception:
            pass

    return "applied"


def set_application_stage(
    conn: sqlite3.Connection,
    job_id: str,
    application_stage: str,
    company_reject_reason: Any = _UNSET,
    application_email_url: Any = _UNSET,
    applied_at: Any = _UNSET,
    expected_salary: Any = _UNSET,
    personal_notes: Any = _UNSET,
    recruiter_contact: Any = _UNSET,
    apply_url: Any = _UNSET,
    work_type: Any = _UNSET,
    follow_up_date: Any = _UNSET,
    follow_up_contact: Any = _UNSET,
    rejected_after_stage: Any = _UNSET,
    interview_plan_json: Any = _UNSET,
) -> int:
    """Обновляет этап отклика, заметки, план интервью, фоллоу-ап и дописывает переход в историю стадий."""
    existing = conn.execute(
        """
        SELECT application_stage, applied_at, application_stage_history_json, company_reject_reason,
               rejected_after_stage, interview_plan_json
        FROM processed_jobs
        WHERE job_id = ?
        """,
        (job_id,),
    ).fetchone()
    if not existing:
        return 0

    now_iso = datetime.now(timezone.utc).isoformat()
    note_for_history = None
    if company_reject_reason is not _UNSET:
        note_for_history = company_reject_reason
    elif existing["application_stage"] != application_stage:
        note_for_history = None

    # Если истории ещё не было, но была старая стадия — зафиксируем сначала её
    existing_history = existing["application_stage_history_json"]
    if not existing_history and existing["application_stage"] and existing["application_stage"] != application_stage:
        base_ts = existing["applied_at"] or now_iso
        existing_history = _append_stage_history(None, existing["application_stage"], base_ts)

    history_json = _append_stage_history(existing_history, application_stage, now_iso, note=note_for_history)

    set_clauses = [
        "user_status = 'applied'",
        "application_stage = ?",
        "applied_at = COALESCE(applied_at, ?)",
        "application_updated_at = ?",
        "application_stage_history_json = ?",
    ]
    params: list[Any] = [application_stage, now_iso, now_iso, history_json]

    if company_reject_reason is not _UNSET:
        set_clauses.append("company_reject_reason = ?")
        params.append((company_reject_reason or "").strip() or None)
    if application_email_url is not _UNSET:
        clean_url = (application_email_url or "").strip() or None
        if clean_url is not None:
            set_clauses.append("application_email_url = ?")
            params.append(clean_url)
        else:
            set_clauses.append("application_email_url = NULL")
    if applied_at is not _UNSET:
        clean_applied_at = (applied_at or "").strip() or None
        if clean_applied_at:
            set_clauses.append("applied_at = ?")
            params.append(clean_applied_at)
    if expected_salary is not _UNSET:
        set_clauses.append("expected_salary = ?")
        params.append((expected_salary or "").strip() or None)
    if personal_notes is not _UNSET:
        set_clauses.append("personal_notes = ?")
        params.append((personal_notes or "").strip() or None)
    if recruiter_contact is not _UNSET:
        set_clauses.append("recruiter_contact = ?")
        params.append((recruiter_contact or "").strip() or None)
    if apply_url is not _UNSET:
        set_clauses.append("apply_url = ?")
        params.append((apply_url or "").strip() or None)
    if work_type is not _UNSET:
        wt = (work_type or "").strip().lower() or None
        set_clauses.append("work_type = ?")
        params.append(wt)
        if wt == "remote":
            set_clauses.append("is_remote = 1")
        elif wt == "onsite":
            set_clauses.append("is_remote = 0")
    if follow_up_date is not _UNSET:
        set_clauses.append("follow_up_date = ?")
        params.append((follow_up_date or "").strip() or None)
    if follow_up_contact is not _UNSET:
        set_clauses.append("follow_up_contact = ?")
        params.append((follow_up_contact or "").strip() or None)

    effective_plan_json = existing["interview_plan_json"]
    if interview_plan_json is not _UNSET:
        effective_plan_json = interview_plan_json
        set_clauses.append("interview_plan_json = ?")
        params.append(interview_plan_json)

    if rejected_after_stage is not _UNSET:
        clean_ras = (rejected_after_stage or "").strip() or None
        if clean_ras is None and application_stage == "rejected_by_company":
            clean_ras = _infer_rejected_after_stage(
                existing["application_stage"], existing_history, effective_plan_json
            )
        set_clauses.append("rejected_after_stage = ?")
        params.append(clean_ras)
    elif application_stage == "rejected_by_company" and not existing["rejected_after_stage"]:
        inferred = _infer_rejected_after_stage(
            existing["application_stage"], existing_history, effective_plan_json
        )
        set_clauses.append("rejected_after_stage = ?")
        params.append(inferred)

    params.append(job_id)
    cur = conn.execute(
        f"UPDATE processed_jobs SET {', '.join(set_clauses)} WHERE job_id = ?",
        tuple(params),
    )
    return cur.rowcount


def create_manual_application(conn: sqlite3.Connection, record: dict[str, Any]) -> dict[str, Any]:
    """Создаёт ручной отклик в таблице processed_jobs со статусом applied."""
    now_iso = datetime.now(timezone.utc).isoformat()
    applied_at = (record.get("applied_at") or "").strip() or now_iso
    stage = (record.get("application_stage") or "applied").strip()
    reason = (record.get("company_reject_reason") or "").strip() or None
    history_json = _append_stage_history(None, stage, applied_at, note=reason)
    wt = (record.get("work_type") or "").strip().lower() or None
    is_remote = 1 if wt == "remote" else (0 if wt == "onsite" else record.get("is_remote"))

    full_record = {
        **record,
        "user_status": "applied",
        "matched": 1,
        "processed_at": record.get("processed_at") or now_iso,
        "date_posted": record.get("date_posted") or applied_at[:10],
        "application_stage": stage,
        "applied_at": applied_at,
        "application_updated_at": now_iso,
        "application_stage_history_json": history_json,
        "work_type": wt,
        "is_remote": is_remote,
    }
    replace_job(conn, full_record)
    return full_record


def list_applied_jobs(conn: sqlite3.Connection) -> list[dict]:
    """Возвращает все вакансии со статусом applied."""
    cur = conn.execute(
        """
        SELECT job_id, site, location, is_remote, work_type, title, company, url, date_posted,
               processed_at, score, tier, user_status, apply_url, ats_domain,
               application_stage, company_reject_reason, application_email_url, application_updated_at,
               applied_at, expected_salary, personal_notes, recruiter_contact, application_stage_history_json,
               follow_up_date, follow_up_contact, rejected_after_stage, interview_plan_json
        FROM processed_jobs
        WHERE user_status = 'applied'
        ORDER BY COALESCE(applied_at, application_updated_at, processed_at) DESC
        """
    )
    return [dict(r) for r in cur.fetchall()]


def list_non_applied_jobs_brief(conn: sqlite3.Connection) -> list[dict]:
    """Возвращает облегчённый список не-applied вакансий для сопоставления с письмами из почты."""
    cur = conn.execute(
        """
        SELECT job_id, company, title, user_status, application_email_url
        FROM processed_jobs
        WHERE COALESCE(user_status, 'new') != 'applied'
          AND company IS NOT NULL AND trim(company) != ''
        ORDER BY processed_at DESC
        """
    )
    return [dict(r) for r in cur.fetchall()]


def get_user_rejected_jobs(conn: sqlite3.Connection) -> list[dict]:
    """Возвращает список вакансий, отклоненных пользователем с указанием причины."""
    cur = conn.execute(
        """
        SELECT job_id, site, location, is_remote, title, company, url,
               enrichment_json, score, tier, score_details_json,
               user_status, user_reject_reason, description, processed_at
        FROM processed_jobs
        WHERE user_status = 'rejected' OR (user_reject_reason IS NOT NULL AND user_reject_reason != '')
        ORDER BY processed_at DESC
        """
    )
    return [dict(r) for r in cur.fetchall()]


def list_all(conn: sqlite3.Connection, include_description: bool = False) -> list[dict]:
    if include_description:
        return [dict(r) for r in conn.execute("SELECT * FROM processed_jobs ORDER BY processed_at DESC")]
    return [
        dict(r)
        for r in conn.execute(
            """
            SELECT job_id, site, location, is_remote, work_type, title, company, url, date_posted,
                   seniority_level, employment_type, job_function, industry, salary,
                   (description IS NOT NULL AND description != '') AS has_description,
                   matched, reject_reason, processed_at,
                   enrichment_json, score, tier, score_details_json, user_status,
                   apply_url, ats_domain, user_reject_reason,
                   application_stage, company_reject_reason, application_email_url, application_updated_at,
                   applied_at, expected_salary, personal_notes, recruiter_contact, application_stage_history_json,
                   follow_up_date, follow_up_contact, rejected_after_stage, interview_plan_json
            FROM processed_jobs
            ORDER BY processed_at DESC
            """
        )
    ]


def get_job_description(conn: sqlite3.Connection, job_id: str) -> str | None:
    row = conn.execute("SELECT description FROM processed_jobs WHERE job_id = ?", (job_id,)).fetchone()
    return row["description"] if row else None


def list_pending_enrichment(conn: sqlite3.Connection, limit: int) -> list[sqlite3.Row]:
    """Вакансии с описанием, прошедшие базовый фильтр, но ещё не обогащённые LLM."""
    return conn.execute(
        """
        SELECT job_id, title, company, location, is_remote, url, date_posted, seniority_level, industry, salary, description
        FROM processed_jobs
        WHERE description IS NOT NULL
          AND description != ''
          AND enrichment_json IS NULL
          AND (reject_reason IS NULL OR reject_reason = '')
        ORDER BY processed_at DESC
        LIMIT ?
        """,
        (limit,),
    ).fetchall()


def list_enriched(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return conn.execute(
        """
        SELECT job_id, title, company, location, is_remote, date_posted, seniority_level,
               industry, salary, description, enrichment_json, reject_reason,
               score, tier, matched
        FROM processed_jobs
        WHERE enrichment_json IS NOT NULL
        """
    ).fetchall()


def list_final_matches(conn: sqlite3.Connection, min_score: int) -> list[dict]:
    return [
        dict(r)
        for r in conn.execute(
            """
            SELECT * FROM processed_jobs
            WHERE matched = 1 AND score IS NOT NULL AND score >= ?
            ORDER BY score DESC, date_posted DESC
            """,
            (min_score,),
        )
    ]


def propagate_company_ats(conn: sqlite3.Connection, company_key: str, ats_domain: str, apply_url: str | None) -> None:
    """Проставляет ATS-домен (и apply_url) всем вакансиям компании, где они ещё не заданы."""
    conn.execute(
        """
        UPDATE processed_jobs
        SET ats_domain = COALESCE(ats_domain, ?),
            apply_url = COALESCE(apply_url, ?)
        WHERE lower(trim(company)) = ?
        """,
        (ats_domain, apply_url, company_key),
    )


def set_job_ats(
    conn: sqlite3.Connection,
    job_id: str,
    ats_domain: str | None,
    apply_url: str | None,
    hide_with_reason: str | None = None,
) -> None:
    """Обновляет ATS-домен/ссылку вакансии; если задан hide_with_reason — скрывает вакансию."""
    if hide_with_reason is not None:
        conn.execute(
            """
            UPDATE processed_jobs
            SET user_status = 'hidden',
                ats_domain = COALESCE(?, ats_domain),
                apply_url = COALESCE(?, apply_url),
                reject_reason = COALESCE(reject_reason, ?)
            WHERE job_id = ?
            """,
            (ats_domain, apply_url, hide_with_reason, job_id),
        )
    else:
        conn.execute(
            """
            UPDATE processed_jobs
            SET ats_domain = COALESCE(?, ats_domain),
                apply_url = COALESCE(?, apply_url)
            WHERE job_id = ?
            """,
            (ats_domain, apply_url, job_id),
        )

