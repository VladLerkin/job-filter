"""Адаптеры поиска вакансий для проверенных площадок (LinkedIn, Hirify, Upwork, FreeHire)."""
from collections.abc import Callable
from dataclasses import dataclass
import logging
from typing import Any
import pandas as pd

logger = logging.getLogger(__name__)

SUPPORTED_SITES = ("linkedin", "hirify", "upwork", "freehire")


@dataclass(frozen=True)
class ScrapeRequest:
    site: str
    term: str
    location: str
    results_wanted: int
    hours_old: int
    easy_apply: bool | None = None
    country_indeed: str = "uk"
    linkedin_company_ids: list[int] | None = None
    hirify_mode: str = "feeds"
    hirify_feed_id: int | str | None = None
    freehire_facets: dict[str, Any] | None = None
    blacklisted_domains: list[str] | None = None
    processed_ids: set[str] | None = None


def _run_freehire(req: ScrapeRequest) -> pd.DataFrame:
    from job_filter.scraping.freehire_adapter import scrape_freehire

    return scrape_freehire(
        facets=req.freehire_facets,
        results_wanted=req.results_wanted,
        hours_old=req.hours_old,
        term=req.term,
        processed_ids=req.processed_ids,
        blacklisted_domains=req.blacklisted_domains,
    )


def _run_upwork(req: ScrapeRequest) -> pd.DataFrame:
    from job_filter.scraping.upwork_adapter import scrape_upwork

    return scrape_upwork(
        term=req.term,
        location=req.location,
        results_wanted=req.results_wanted,
        hours_old=req.hours_old,
        processed_ids=req.processed_ids,
    )


def _run_hirify(req: ScrapeRequest) -> pd.DataFrame:
    from job_filter.scraping.hirify_adapter import (
        scrape_hirify,
        scrape_hirify_active_feeds,
        scrape_hirify_feed,
    )

    if req.hirify_mode == "feeds":
        if req.hirify_feed_id is not None and str(req.hirify_feed_id).strip() not in ("", "all_active", "all"):
            try:
                feed_id_int = int(req.hirify_feed_id)
                return scrape_hirify_feed(
                    feed_id=feed_id_int,
                    results_wanted=req.results_wanted,
                    hours_old=req.hours_old,
                    processed_ids=req.processed_ids,
                )
            except ValueError:
                logger.warning("Некорректный feed_id %s, переключаемся на все активные фильтры", req.hirify_feed_id)
        return scrape_hirify_active_feeds(
            results_wanted=req.results_wanted,
            hours_old=req.hours_old,
            processed_ids=req.processed_ids,
        )

    return scrape_hirify(
        term=req.term,
        location=req.location,
        results_wanted=req.results_wanted,
        hours_old=req.hours_old,
        processed_ids=req.processed_ids,
    )


def _run_linkedin(req: ScrapeRequest) -> pd.DataFrame:
    from job_filter.scraping.linkedin import scrape_linkedin_search

    return scrape_linkedin_search(
        term=req.term,
        location=req.location,
        results_wanted=req.results_wanted,
        hours_old=req.hours_old,
        easy_apply=req.easy_apply,
        linkedin_company_ids=req.linkedin_company_ids,
        processed_ids=req.processed_ids,
    )


_PROVIDER_DISPATCH: dict[str, Callable[[ScrapeRequest], pd.DataFrame]] = {
    "freehire": _run_freehire,
    "upwork": _run_upwork,
    "hirify": _run_hirify,
    "linkedin": _run_linkedin,
}


def execute_scrape(req: ScrapeRequest) -> pd.DataFrame:
    """Выполняет поиск через реестр провайдеров по структурированному запросу."""
    site = (req.site or "linkedin").strip().lower()
    handler = _PROVIDER_DISPATCH.get(site)
    if handler is None:
        raise ValueError(
            f"Неподдерживаемый или заблокированный провайдер '{site}'. "
            f"Доступны только: {', '.join(SUPPORTED_SITES)}"
        )
    return handler(req)


def scrape_site(
    site: str,
    term: str,
    location: str,
    results_wanted: int,
    hours_old: int,
    easy_apply: bool | None,
    country_indeed: str = "uk",
    linkedin_company_ids: list[int] | None = None,
    hirify_mode: str = "feeds",
    hirify_feed_id: int | str | None = None,
    freehire_facets: dict[str, Any] | None = None,
    blacklisted_domains: list[str] | None = None,
    processed_ids: set[str] | None = None,
) -> pd.DataFrame:
    """Вызывает специализированный адаптер для проверенных провайдеров (LinkedIn, Hirify, Upwork, FreeHire)."""
    return execute_scrape(
        ScrapeRequest(
            site=site,
            term=term,
            location=location,
            results_wanted=results_wanted,
            hours_old=hours_old,
            easy_apply=easy_apply,
            country_indeed=country_indeed,
            linkedin_company_ids=linkedin_company_ids,
            hirify_mode=hirify_mode,
            hirify_feed_id=hirify_feed_id,
            freehire_facets=freehire_facets,
            blacklisted_domains=blacklisted_domains,
            processed_ids=processed_ids,
        )
    )
