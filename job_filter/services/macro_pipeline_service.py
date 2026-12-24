"""Оркестратор макро-пайплайна: последовательный обход включённых провайдеров и LLM-обогащение."""
from collections.abc import Callable
import logging
import math
import threading
from typing import Any

from job_filter import config
from job_filter.db.connection import connect
from job_filter.services.log_i18n import LocalizedLog
from job_filter.services import pipeline as _pipeline
from job_filter.services.pipeline_settings_service import (
    get_macro_settings,
    get_provider_check_status,
    save_macro_settings,
)

logger = logging.getLogger(__name__)

def run_macro_pipeline(
    settings_override: dict[str, Any] | None = None,
    search_terms: str | list[str] = config.DEFAULT_SEARCH_TERMS,
    llm_model: str = config.DEFAULT_MODEL,
    on_progress: Callable[[str], None] | None = None,
    cancel_event: threading.Event | None = None,
) -> dict[str, Any]:
    """
    Макро-обход всех включённых в настройках систем (Hirify, Upwork, LinkedIn)
    с автоматическим расчётом окна времени hours_old от последней проверки каждого источника.
    """
    def emit(msg: str) -> None:
        logger.info("%s", msg)
        if on_progress:
            on_progress(msg)

    conn = connect()
    try:
        macro_cfg = save_macro_settings(conn, settings_override) if settings_override else get_macro_settings(conn)
        check_status = get_provider_check_status(conn)
    finally:
        conn.close()

    exec_mode = macro_cfg.get("execution_mode", "per_provider")
    hours_mode = macro_cfg.get("hours_mode", "auto_from_last_run")
    default_hours = int(macro_cfg.get("default_hours_old") or 12)
    max_auto_hours = int(macro_cfg.get("max_auto_hours_old") or 48)
    results_wanted = int(macro_cfg.get("results_wanted") or 50)
    llm_limit = int(macro_cfg.get("llm_limit") or 50)
    steps = [s for s in (macro_cfg.get("steps") or []) if s.get("enabled")]

    emit(
        LocalizedLog(
            "macro.start_per_provider" if exec_mode == "per_provider" else "macro.start_batch",
            count=len(steps),
        )
    )

    run_llm_each = exec_mode == "per_provider"
    completed_steps = 0

    for step_idx, step in enumerate(steps, start=1):
        if cancel_event and cancel_event.is_set():
            emit(LocalizedLog("macro.stopped"))
            break

        site = (step.get("site") or "linkedin").strip().lower()
        p_info = check_status.get(site) or {}
        hours_since = p_info.get("hours_since_last_check")

        if hours_mode == "auto_from_last_run" and hours_since is not None:
            effective_hours = min(max(1, math.ceil(hours_since) + 1), max_auto_hours)
            emit(
                LocalizedLog(
                    "macro.step_auto",
                    idx=step_idx,
                    total=len(steps),
                    site=site.upper(),
                    hours_since=hours_since,
                    hours=effective_hours,
                )
            )
        else:
            effective_hours = default_hours
            emit(
                LocalizedLog(
                    "macro.step_first" if hours_since is None else "macro.step_fixed",
                    idx=step_idx,
                    total=len(steps),
                    site=site.upper(),
                    hours=effective_hours,
                )
            )

        easy_apply = True if step.get("easy_apply") else None
        hirify_mode = step.get("hirify_mode") or "feeds"
        hirify_feed_id = step.get("hirify_feed_id")
        locations = step.get("locations") or ["EMEA"]

        if site == "hirify" and hirify_mode == "feeds":
            _pipeline.fetch_and_filter_jobs(
                search_terms=search_terms,
                site_names=["hirify"],
                location="Worldwide",
                results_wanted=results_wanted,
                hours_old=effective_hours,
                run_llm_enrichment=run_llm_each,
                llm_model=llm_model,
                llm_limit=llm_limit,
                on_progress=on_progress,
                hirify_mode="feeds",
                hirify_feed_id=hirify_feed_id,
                cancel_event=cancel_event,
            )
        elif site == "freehire":
            _pipeline.fetch_and_filter_jobs(
                search_terms=search_terms,
                site_names=["freehire"],
                location="Worldwide",
                results_wanted=results_wanted,
                hours_old=effective_hours,
                run_llm_enrichment=run_llm_each,
                llm_model=llm_model,
                llm_limit=llm_limit,
                on_progress=on_progress,
                freehire_facets=step.get("freehire_facets"),
                cancel_event=cancel_event,
            )
        else:
            for loc_idx, loc in enumerate(locations, start=1):
                if cancel_event and cancel_event.is_set():
                    break
                eff_loc = loc
                if loc_idx > 1:
                    emit(LocalizedLog("macro.next_location", site=site, location=eff_loc, idx=loc_idx, total=len(locations)))
                _pipeline.fetch_and_filter_jobs(
                    search_terms=search_terms,
                    site_names=[site],
                    location=eff_loc,
                    country_indeed="uk",
                    results_wanted=results_wanted,
                    hours_old=effective_hours,
                    easy_apply=easy_apply,
                    run_llm_enrichment=run_llm_each,
                    llm_model=llm_model,
                    llm_limit=llm_limit,
                    on_progress=on_progress,
                    hirify_mode=hirify_mode,
                    hirify_feed_id=hirify_feed_id,
                    cancel_event=cancel_event,
                )
        completed_steps += 1

    if exec_mode == "batch_all_then_llm" and not (cancel_event and cancel_event.is_set()):
        emit(LocalizedLog("macro.final_llm"))
        conn = connect()
        try:
            _pipeline.enrich_and_score_pending_jobs(
                conn,
                model=llm_model,
                limit=llm_limit,
                on_progress=on_progress,
                cancel_event=cancel_event,
            )
        finally:
            conn.close()

    emit(LocalizedLog("macro.finished", completed=completed_steps, total=len(steps)))
    return {
        "completed_steps": completed_steps,
        "steps_executed": completed_steps,
        "total_steps": len(steps),
        "execution_mode": exec_mode,
    }

