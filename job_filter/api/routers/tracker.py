"""Роуты синхронизации статусов откликов (трекер и Gmail IMAP)."""
import sqlite3
from fastapi import APIRouter, Depends, HTTPException, Query

from job_filter.api.deps import get_db
from job_filter.api.schemas import (
    ApproveDiscoveredApplicationsRequest,
    SyncGmailTrackerRequest,
    SyncTrackerRequest,
)
from job_filter.llm.agy_client import LLMError
from job_filter.services import tracker_service
from job_filter.services.gmail_imap import GmailImapError

router = APIRouter(prefix="/api/jobs/applied-tracker", tags=["tracker"])


@router.get("/prompt")
def get_applied_tracker_prompt(
    skill_name: str = Query("@job-application-tracker"),
    conn: sqlite3.Connection = Depends(get_db),
):
    return tracker_service.get_tracker_prompt(conn, skill_name=skill_name)


@router.post("/sync")
def sync_applied_tracker_endpoint(
    body: SyncTrackerRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    try:
        return tracker_service.sync_applied_tracker(
            conn,
            report_text=body.report_text,
            skill_name=body.skill_name,
            apply_updates=body.apply_updates,
        )
    except LLMError as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.get("/gmail-status")
def get_applied_tracker_gmail_status():
    return tracker_service.get_gmail_imap_status()


@router.post("/sync-gmail")
def sync_applied_tracker_gmail_endpoint(
    body: SyncGmailTrackerRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    try:
        return tracker_service.sync_applied_tracker_from_gmail(
            conn,
            days=body.days,
            apply_updates=body.apply_updates,
        )
    except GmailImapError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except LLMError as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.post("/approve-discovered")
def approve_discovered_applications_endpoint(
    body: ApproveDiscoveredApplicationsRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    return tracker_service.approve_discovered_applications(
        conn,
        [item.model_dump() for item in body.items],
    )
