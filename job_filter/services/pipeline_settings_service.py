"""Настройки UI поиска, макро-пайплайна и учёт времени последних проверок провайдеров."""
from datetime import datetime, timezone
import json
import math
import sqlite3
from typing import Any

from job_filter import config
from job_filter.repositories import jobs_repo, metadata_repo

PROVIDER_CHECKS_META_KEY = "provider_check_timestamps_v1"
MACRO_SETTINGS_META_KEY = "macro_pipeline_settings_v1"
SEARCH_UI_SETTINGS_META_KEY = "search_ui_settings_v1"
ALL_PROVIDERS = ("linkedin", "hirify", "upwork", "freehire")

DEFAULT_SEARCH_UI_SETTINGS: dict[str, Any] = {
    "provider": "linkedin",
    "search_terms": ", ".join(config.DEFAULT_SEARCH_TERMS),
    "locations_by_provider": {
        "linkedin": "EMEA",
        "upwork": "Worldwide",
        "hirify": "Worldwide",
    },
    "llm_limit": 50,
    "easy_apply": False,
    "hirify_mode": "feeds",
    "hirify_feed_id": "all_active",
    "freehire_facets": None,
}

DEFAULT_MACRO_SETTINGS: dict[str, Any] = {
    "execution_mode": "per_provider",  # "per_provider" | "batch_all_then_llm"
    "hours_mode": "auto_from_last_run",  # "auto_from_last_run" | "fixed"
    "default_hours_old": 12,
    "max_auto_hours_old": 48,
    "results_wanted": 50,
    "llm_limit": 50,
    "steps": [
        {
            "site": "hirify",
            "enabled": True,
            "hirify_mode": "feeds",
            "hirify_feed_id": "all_active",
            "locations": ["Worldwide"],
            "easy_apply": False,
        },
        {
            "site": "freehire",
            "enabled": True,
            "locations": ["Worldwide"],
            "easy_apply": False,
            "freehire_facets": None,
        },
        {
            "site": "upwork",
            "enabled": True,
            "locations": ["Worldwide"],
            "easy_apply": False,
        },
        {
            "site": "linkedin",
            "enabled": True,
            "locations": ["EMEA", "Worldwide"],
            "easy_apply": False,
        },
    ],
}


def record_provider_check(
    conn: sqlite3.Connection,
    site: str,
    location: str | None = None,
    hours_old: int = 4,
    hours_old_used: int | None = None,
    fetched_count: int = 0,
    matched_count: int = 0,
) -> None:
    site_key = (site or "linkedin").strip().lower()
    eff_hours = hours_old_used if hours_old_used is not None else hours_old
    current = metadata_repo.get_app_metadata_json(conn, PROVIDER_CHECKS_META_KEY) or {}
    current[site_key] = {
        "last_checked_at": datetime.now(timezone.utc).isoformat(),
        "last_location": location,
        "last_hours_old": eff_hours,
        "last_fetched_count": fetched_count,
        "last_matched_count": matched_count,
    }
    metadata_repo.set_app_metadata_json(conn, PROVIDER_CHECKS_META_KEY, current)


def get_provider_check_status(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    stored = metadata_repo.get_app_metadata_json(conn, PROVIDER_CHECKS_META_KEY) or {}
    fallback_by_site = jobs_repo.get_last_processed_at_by_site(conn)
    macro_cfg = get_macro_settings(conn)
    default_hours = int(macro_cfg.get("default_hours_old") or 12)
    max_auto_hours = int(macro_cfg.get("max_auto_hours_old") or 48)

    now_utc = datetime.now(timezone.utc)
    result: dict[str, dict[str, Any]] = {}

    for site in ALL_PROVIDERS:
        info = dict(stored.get(site) or {})
        last_ts = info.get("last_checked_at") or fallback_by_site.get(site)
        hours_since: float | None = None
        recommended_hours = default_hours

        if last_ts:
            try:
                dt = datetime.fromisoformat(last_ts.replace("Z", "+00:00"))
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                delta_sec = max(0.0, (now_utc - dt).total_seconds())
                hours_since = round(delta_sec / 3600.0, 1)
                recommended_hours = min(max(1, math.ceil(delta_sec / 3600.0) + 1), max_auto_hours)
            except Exception:
                last_ts = None

        result[site] = {
            "site": site,
            "last_checked_at": last_ts,
            "hours_since": hours_since,
            "hours_since_last_check": hours_since,
            "recommended_hours_old": recommended_hours,
            "last_location": info.get("last_location"),
            "last_hours_old": info.get("last_hours_old"),
            "fetched_count": info.get("last_fetched_count"),
            "matched_count": info.get("last_matched_count"),
            "last_fetched_count": info.get("last_fetched_count"),
            "last_matched_count": info.get("last_matched_count"),
        }
    return result


def get_macro_settings(conn: sqlite3.Connection) -> dict[str, Any]:
    stored = metadata_repo.get_app_metadata_json(conn, MACRO_SETTINGS_META_KEY)
    if not stored:
        return json_clone_macro_defaults()

    merged = json_clone_macro_defaults()
    for k in ("execution_mode", "hours_mode", "default_hours_old", "max_auto_hours_old", "results_wanted", "llm_limit"):
        if k in stored and stored[k] is not None:
            merged[k] = stored[k]

    if isinstance(stored.get("steps"), list) and stored["steps"]:
        steps_by_site = {s.get("site"): s for s in stored["steps"] if isinstance(s, dict) and s.get("site")}
        new_steps = []
        for def_step in merged["steps"]:
            s_name = def_step["site"]
            if s_name in steps_by_site:
                upd = {**def_step, **steps_by_site[s_name]}
                locs = upd.get("locations") or def_step["locations"]
                upd["locations"] = locs
                new_steps.append(upd)
            else:
                disabled_step = {**def_step, "enabled": False}
                new_steps.append(disabled_step)
        merged["steps"] = new_steps
    return merged


def json_clone_macro_defaults() -> dict[str, Any]:
    import copy
    return copy.deepcopy(DEFAULT_MACRO_SETTINGS)


def save_macro_settings(conn: sqlite3.Connection, settings: dict[str, Any]) -> dict[str, Any]:
    current = get_macro_settings(conn)
    for k in ("execution_mode", "hours_mode", "default_hours_old", "max_auto_hours_old", "results_wanted", "llm_limit"):
        if k in settings and settings[k] is not None:
            current[k] = settings[k]
    if isinstance(settings.get("steps"), list) and settings["steps"]:
        current["steps"] = settings["steps"]
    metadata_repo.set_app_metadata_json(conn, MACRO_SETTINGS_META_KEY, current)
    return get_macro_settings(conn)


def get_search_ui_settings(conn: sqlite3.Connection) -> dict[str, Any]:
    """Возвращает сохранённые настройки верхней панели поиска и фасетов FreeHire из app_metadata."""
    import copy
    merged = copy.deepcopy(DEFAULT_SEARCH_UI_SETTINGS)
    stored = metadata_repo.get_app_metadata_json(conn, SEARCH_UI_SETTINGS_META_KEY)
    if not stored:
        return merged

    for k in ("provider", "search_terms", "llm_limit", "easy_apply", "hirify_mode", "hirify_feed_id"):
        if k in stored and stored[k] is not None:
            merged[k] = stored[k]

    if isinstance(stored.get("locations_by_provider"), dict):
        merged["locations_by_provider"] = {
            **merged["locations_by_provider"],
            **{str(k): str(v) for k, v in stored["locations_by_provider"].items() if v is not None},
        }

    if isinstance(stored.get("freehire_facets"), dict):
        merged["freehire_facets"] = stored["freehire_facets"]

    return merged


def save_search_ui_settings(conn: sqlite3.Connection, settings: dict[str, Any]) -> dict[str, Any]:
    """Частично или полностью обновляет настройки верхней панели поиска и фасетов FreeHire в app_metadata."""
    current = get_search_ui_settings(conn)
    for k in ("provider", "search_terms", "llm_limit", "easy_apply", "hirify_mode", "hirify_feed_id"):
        if k in settings and settings[k] is not None:
            current[k] = settings[k]

    if isinstance(settings.get("locations_by_provider"), dict):
        current["locations_by_provider"] = {
            **current.get("locations_by_provider", {}),
            **{str(k): str(v) for k, v in settings["locations_by_provider"].items() if v is not None},
        }

    if "freehire_facets" in settings and settings["freehire_facets"] is not None:
        if isinstance(settings["freehire_facets"], dict):
            current["freehire_facets"] = settings["freehire_facets"]

    metadata_repo.set_app_metadata_json(conn, SEARCH_UI_SETTINGS_META_KEY, current)
    return get_search_ui_settings(conn)
