"""Роуты работы со списком вакансий, статусами и пересчётом скоров."""
import sqlite3
from fastapi import APIRouter, Depends, HTTPException, Query

from job_filter.api.deps import get_db
from job_filter.api.schemas import (
    ApproveDiscoveredApplicationsRequest,
    AutoApplyRequest,
    CreateManualApplicationRequest,
    SyncGmailTrackerRequest,
    SyncTrackerRequest,
    UpdateApplicationStageRequest,
    UpdateStatusRequest,
)
from job_filter.llm.agy_client import LLMError
from job_filter.repositories.jobs_repo import _UNSET
from job_filter.services import auto_apply_service, jobs_service, skills_service
from job_filter.services.auto_apply_service import AutoApplyError
from job_filter.services.gmail_imap import GmailImapError

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


@router.get("")
def list_jobs(
    tab: str = Query("top", description="top | good | fair | pending | applied | rejected | actionable"),
    conn: sqlite3.Connection = Depends(get_db),
):
    return jobs_service.list_jobs(conn, tab=tab)


@router.get("/analytics")
def get_jobs_analytics(
    days: int = Query(0, ge=0, le=3650, description="0 = all time, or N recent days"),
    conn: sqlite3.Connection = Depends(get_db),
):
    """Возвращает агрегированную статистику, воронку откликов, динамику по дням и источники."""
    return jobs_service.get_analytics(conn, days=days)


@router.post("/rescore")
def rescore_all_enriched_jobs(conn: sqlite3.Connection = Depends(get_db)):
    updated = skills_service.rescore_all_jobs(conn)
    return {"rescored": updated}


@router.get("/rescore-diff")
def preview_rescore_diff(conn: sqlite3.Connection = Depends(get_db)):
    """Сухой прогон пересчёта скоринга без записи в БД."""
    return skills_service.preview_rescore_diff(conn)


@router.get("/{job_id}/description")
def get_job_description_endpoint(
    job_id: str,
    conn: sqlite3.Connection = Depends(get_db),
):
    desc = jobs_service.get_description(conn, job_id)
    if desc is None:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"job_id": job_id, "description": desc}


@router.patch("/{job_id}/status")
def update_job_status(
    job_id: str,
    body: UpdateStatusRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    ok = jobs_service.update_status(
        conn,
        job_id,
        body.user_status,
        user_reject_reason=body.user_reject_reason,
    )
    if not ok:
        raise HTTPException(status_code=404, detail="Job not found")
    return {
        "job_id": job_id,
        "user_status": body.user_status,
        "user_reject_reason": body.user_reject_reason,
    }


@router.get("/user-rejections")
def list_user_rejections(conn: sqlite3.Connection = Depends(get_db)):
    """Возвращает список отклоненных пользователем вакансий с причинами для обучения."""
    return jobs_service.get_user_rejections(conn)


@router.post("/{job_id}/opened")
def record_job_opened(
    job_id: str,
    conn: sqlite3.Connection = Depends(get_db),
):
    last_op = jobs_service.record_opened(conn, job_id)
    if not last_op:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"status": "ok", "last_opened_job": last_op}


@router.get("/last-opened")
def get_last_opened_job():
    from job_filter.services.blacklist_service import last_opened_tracker
    return {"last_opened_job": last_opened_tracker.get()}


@router.post("/manual-application")
def create_manual_application_endpoint(
    body: CreateManualApplicationRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    return jobs_service.create_manual_application(conn, body.model_dump())


@router.patch("/{job_id}/application-stage")
def update_job_application_stage(
    job_id: str,
    body: UpdateApplicationStageRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    fields = body.model_fields_set
    updated_job = jobs_service.update_application_stage(
        conn,
        job_id=job_id,
        application_stage=body.application_stage,
        company_reject_reason=body.company_reject_reason if "company_reject_reason" in fields else _UNSET,
        application_email_url=body.application_email_url if "application_email_url" in fields else _UNSET,
        applied_at=body.applied_at if "applied_at" in fields else _UNSET,
        expected_salary=body.expected_salary if "expected_salary" in fields else _UNSET,
        personal_notes=body.personal_notes if "personal_notes" in fields else _UNSET,
        recruiter_contact=body.recruiter_contact if "recruiter_contact" in fields else _UNSET,
        apply_url=body.apply_url if "apply_url" in fields else _UNSET,
        work_type=body.work_type if "work_type" in fields else _UNSET,
        follow_up_date=body.follow_up_date if "follow_up_date" in fields else _UNSET,
        follow_up_contact=body.follow_up_contact if "follow_up_contact" in fields else _UNSET,
        rejected_after_stage=body.rejected_after_stage if "rejected_after_stage" in fields else _UNSET,
        interview_plan=[s.model_dump() for s in body.interview_plan] if "interview_plan" in fields and body.interview_plan is not None else (_UNSET if "interview_plan" not in fields else []),
    )
    if not updated_job:
        raise HTTPException(status_code=404, detail="Job not found")
    return {
        "job_id": job_id,
        "user_status": "applied",
        "application_stage": updated_job.get("application_stage"),
        "company_reject_reason": updated_job.get("company_reject_reason"),
        "application_email_url": updated_job.get("application_email_url"),
        "applied_at": updated_job.get("applied_at"),
        "expected_salary": updated_job.get("expected_salary"),
        "personal_notes": updated_job.get("personal_notes"),
        "recruiter_contact": updated_job.get("recruiter_contact"),
        "apply_url": updated_job.get("apply_url"),
        "work_type": updated_job.get("work_type"),
        "follow_up_date": updated_job.get("follow_up_date"),
        "follow_up_contact": updated_job.get("follow_up_contact"),
        "rejected_after_stage": updated_job.get("rejected_after_stage"),
        "interview_plan": updated_job.get("interview_plan", []),
        "application_stage_history": updated_job.get("application_stage_history", []),
    }


@router.get("/applied-tracker/prompt")
def get_applied_tracker_prompt(
    skill_name: str = Query("@job-application-tracker"),
    conn: sqlite3.Connection = Depends(get_db),
):
    return jobs_service.get_tracker_prompt(conn, skill_name=skill_name)


@router.post("/applied-tracker/sync")
def sync_applied_tracker_endpoint(
    body: SyncTrackerRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    try:
        return jobs_service.sync_applied_tracker(
            conn,
            report_text=body.report_text,
            skill_name=body.skill_name,
            apply_updates=body.apply_updates,
        )
    except LLMError as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.get("/applied-tracker/gmail-status")
def get_applied_tracker_gmail_status():
    return jobs_service.get_gmail_imap_status()


@router.post("/applied-tracker/sync-gmail")
def sync_applied_tracker_gmail_endpoint(
    body: SyncGmailTrackerRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    try:
        return jobs_service.sync_applied_tracker_from_gmail(
            conn,
            days=body.days,
            apply_updates=body.apply_updates,
        )
    except GmailImapError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except LLMError as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.post("/applied-tracker/approve-discovered")
def approve_discovered_applications_endpoint(
    body: ApproveDiscoveredApplicationsRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    return jobs_service.approve_discovered_applications(
        conn,
        [item.model_dump() for item in body.items],
    )


@router.get("/auto-apply/status")
def get_auto_apply_status_endpoint():
    """Статус локального сервера job-auto-applier и загруженного PDF."""
    return auto_apply_service.get_applier_status()


@router.post("/auto-apply/start")
def start_auto_apply_server_endpoint():
    """Запускает локальный сервер job-auto-applier, если он ещё не запущен."""
    try:
        res = auto_apply_service.ensure_applier_running()
        return {"status": "ok", **res}
    except AutoApplyError as e:
        raise HTTPException(status_code=e.status_code, detail=str(e))


@router.post("/auto-apply/stop")
def stop_auto_apply_endpoint():
    """Останавливает текущее автозаполнение в job-auto-applier."""
    try:
        return auto_apply_service.stop_auto_apply()
    except AutoApplyError as e:
        raise HTTPException(status_code=e.status_code, detail=str(e))


@router.post("/{job_id}/auto-apply")
def trigger_job_auto_apply_endpoint(
    job_id: str,
    body: AutoApplyRequest | None = None,
    conn: sqlite3.Connection = Depends(get_db),
):
    """Запускает авто-отклик через job-auto-applier, используя профиль и PDF из job-filter."""
    req = body or AutoApplyRequest()
    try:
        return auto_apply_service.trigger_auto_apply(
            conn,
            job_id,
            auto_submit=req.auto_submit,
            max_passes=req.max_passes,
            provider=req.provider,
            agy_model=req.agy_model,
        )
    except AutoApplyError as e:
        raise HTTPException(status_code=e.status_code, detail=str(e))



