"""SQL-доступ к профилю кандидата (таблица candidate_settings, одна строка id=1)."""
import json
import sqlite3
from datetime import datetime, timezone
from typing import Any

from job_filter.db.seed_data import DEFAULT_GEO_PREFERENCES


def get_settings(conn: sqlite3.Connection) -> dict[str, Any]:
    row = conn.execute(
        "SELECT profile_text, cv_text, geo_preferences_json, resume_profile_json, updated_at FROM candidate_settings WHERE id = 1"
    ).fetchone()
    if not row:
        return {
            "profile_text": "",
            "cv_text": "",
            "geo_preferences": dict(DEFAULT_GEO_PREFERENCES),
            "resume_profile": None,
            "updated_at": "",
        }

    if hasattr(row, "keys"):
        p_text = row["profile_text"] or ""
        c_text = row["cv_text"] or ""
        geo_raw = row["geo_preferences_json"]
        rp_raw = row["resume_profile_json"]
        u_at = row["updated_at"] or ""
    else:
        p_text = (row[0] or "") if len(row) > 0 else ""
        c_text = (row[1] or "") if len(row) > 1 else ""
        geo_raw = row[2] if len(row) > 2 else None
        rp_raw = row[3] if len(row) > 3 else None
        u_at = (row[4] or "") if len(row) > 4 else ""

    geo_prefs = None
    if geo_raw:
        try:
            geo_prefs = json.loads(geo_raw)
        except Exception:
            pass

    if not isinstance(geo_prefs, dict):
        geo_prefs = dict(DEFAULT_GEO_PREFERENCES)
    else:
        geo_prefs.setdefault("reject_business_travel", True)
        geo_prefs.setdefault("citizenships", ["Russia"])
        geo_prefs.setdefault("allow_ru_remote", True)

    resume_profile = None
    if rp_raw:
        try:
            parsed_rp = json.loads(rp_raw)
            if isinstance(parsed_rp, dict):
                resume_profile = parsed_rp
        except Exception:
            pass

    return {
        "profile_text": p_text,
        "cv_text": c_text,
        "geo_preferences": geo_prefs,
        "resume_profile": resume_profile,
        "updated_at": u_at,
    }


def save_settings(
    conn: sqlite3.Connection,
    profile_text: str,
    cv_text: str,
    geo_preferences: dict | str | None = None,
    resume_profile: dict | str | None = None,
    preserve_resume_profile: bool = True,
) -> dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    current: dict[str, Any] | None = None
    if geo_preferences is None or (resume_profile is None and preserve_resume_profile):
        current = get_settings(conn)

    if geo_preferences is None:
        geo_dict = (current or {}).get("geo_preferences") or DEFAULT_GEO_PREFERENCES
    elif isinstance(geo_preferences, str):
        try:
            geo_dict = json.loads(geo_preferences)
        except Exception:
            geo_dict = dict(DEFAULT_GEO_PREFERENCES)
    elif isinstance(geo_preferences, dict):
        geo_dict = geo_preferences
    else:
        geo_dict = dict(DEFAULT_GEO_PREFERENCES)

    if resume_profile is None and preserve_resume_profile:
        rp_dict = (current or {}).get("resume_profile")
    elif isinstance(resume_profile, str):
        try:
            rp_dict = json.loads(resume_profile)
        except Exception:
            rp_dict = None
    elif isinstance(resume_profile, dict):
        rp_dict = resume_profile
    else:
        rp_dict = None

    geo_json = json.dumps(geo_dict, ensure_ascii=False)
    rp_json = json.dumps(rp_dict, ensure_ascii=False) if rp_dict is not None else None

    conn.execute(
        """
        INSERT INTO candidate_settings (id, profile_text, cv_text, geo_preferences_json, resume_profile_json, updated_at)
        VALUES (1, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            profile_text = excluded.profile_text,
            cv_text = excluded.cv_text,
            geo_preferences_json = excluded.geo_preferences_json,
            resume_profile_json = excluded.resume_profile_json,
            updated_at = excluded.updated_at
        """,
        (profile_text, cv_text, geo_json, rp_json, now_iso),
    )
    conn.commit()
    return {
        "profile_text": profile_text,
        "cv_text": cv_text,
        "geo_preferences": geo_dict,
        "resume_profile": rp_dict,
        "updated_at": now_iso,
    }


def create_resume_profile_backup(
    conn: sqlite3.Connection,
    resume_profile: dict[str, Any],
    label: str = "Snapshot",
    max_keep: int = 25,
) -> dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    clean_label = (label or "Snapshot").strip() or "Snapshot"
    rp_json = json.dumps(resume_profile, ensure_ascii=False)
    cur = conn.execute(
        "INSERT INTO resume_profile_backups (label, resume_profile_json, created_at) VALUES (?, ?, ?)",
        (clean_label, rp_json, now_iso),
    )
    backup_id = cur.lastrowid
    # Keep only the latest `max_keep` backups
    conn.execute(
        """
        DELETE FROM resume_profile_backups
        WHERE backup_id NOT IN (
            SELECT backup_id FROM resume_profile_backups
            ORDER BY backup_id DESC
            LIMIT ?
        )
        """,
        (max_keep,),
    )
    conn.commit()
    return {
        "backup_id": backup_id,
        "label": clean_label,
        "created_at": now_iso,
        "resume_profile": resume_profile,
    }


def list_resume_profile_backups(
    conn: sqlite3.Connection,
    limit: int = 25,
) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT backup_id, label, resume_profile_json, created_at
        FROM resume_profile_backups
        ORDER BY backup_id DESC
        LIMIT ?
        """,
        (limit,),
    ).fetchall()
    result: list[dict[str, Any]] = []
    for row in rows:
        bid = row["backup_id"] if hasattr(row, "keys") else row[0]
        lbl = row["label"] if hasattr(row, "keys") else row[1]
        raw = row["resume_profile_json"] if hasattr(row, "keys") else row[2]
        created = row["created_at"] if hasattr(row, "keys") else row[3]
        rp = None
        try:
            rp = json.loads(raw) if raw else None
        except Exception:
            rp = None
        result.append({
            "backup_id": bid,
            "label": lbl,
            "created_at": created,
            "resume_profile": rp,
        })
    return result


def get_resume_profile_backup(
    conn: sqlite3.Connection,
    backup_id: int,
) -> dict[str, Any] | None:
    row = conn.execute(
        "SELECT backup_id, label, resume_profile_json, created_at FROM resume_profile_backups WHERE backup_id = ?",
        (backup_id,),
    ).fetchone()
    if not row:
        return None
    bid = row["backup_id"] if hasattr(row, "keys") else row[0]
    lbl = row["label"] if hasattr(row, "keys") else row[1]
    raw = row["resume_profile_json"] if hasattr(row, "keys") else row[2]
    created = row["created_at"] if hasattr(row, "keys") else row[3]
    try:
        rp = json.loads(raw) if raw else None
    except Exception:
        rp = None
    return {
        "backup_id": bid,
        "label": lbl,
        "created_at": created,
        "resume_profile": rp,
    }


