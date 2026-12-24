"""Доменный пакет трекинга откликов: стадии, Gmail URL и матчинг обновлений."""
from job_filter.tracker.gmail_urls import (
    build_gmail_direct_url,
    build_gmail_search_url,
    is_generic_gmail_search_url,
    normalize_gmail_email_url,
)
from job_filter.tracker.matching import (
    ACTIVE_INTERVIEW_STAGES,
    STAGE_PRIORITY,
    VALID_APPLICATION_STAGES,
    match_updates_to_applied_jobs,
    normalize_discovered_applications,
    normalize_stage,
    parse_tracker_report_heuristic,
)

__all__ = [
    "ACTIVE_INTERVIEW_STAGES",
    "STAGE_PRIORITY",
    "VALID_APPLICATION_STAGES",
    "build_gmail_direct_url",
    "build_gmail_search_url",
    "is_generic_gmail_search_url",
    "match_updates_to_applied_jobs",
    "normalize_discovered_applications",
    "normalize_gmail_email_url",
    "normalize_stage",
    "parse_tracker_report_heuristic",
]
