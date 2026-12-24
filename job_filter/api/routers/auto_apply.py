"""Роуты интеграции с job-auto-applier (автозаполнение откликов)."""
import sqlite3
from fastapi import APIRouter, Depends, HTTPException

from job_filter.api.deps import get_db
from job_filter.api.schemas import AutoApplyRequest
from job_filter.services import auto_apply_service
from job_filter.services.auto_apply_service import AutoApplyError

router = APIRouter(prefix="/api/jobs", tags=["auto-apply"])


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
