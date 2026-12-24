"""Роуты запуска и мониторинга фонового пайплайна поиска и скоринга."""
from fastapi import APIRouter
from job_filter.api.schemas import (
    MacroSettingsRequest,
    RunMacroRequest,
    RunPipelineRequest,
    SearchUiSettingsRequest,
)
from job_filter.db.connection import connect
from job_filter.llm.agy_client import check_agy_status
from job_filter.services.pipeline_settings_service import (
    get_macro_settings,
    get_provider_check_status,
    get_search_ui_settings,
    save_macro_settings,
    save_search_ui_settings,
)
from job_filter.services.pipeline_runner import pipeline_runner

router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])


@router.post("/start")
def start_pipeline(req: RunPipelineRequest):
    started = pipeline_runner.start(req.model_dump())
    if not started:
        status = pipeline_runner.get_status()
        return {"status": "already_running", "logs_count": len(status["logs"])}
    return {"status": "started"}


@router.post("/start-macro")
def start_macro_pipeline(req: RunMacroRequest):
    payload = req.model_dump()
    payload["macro_mode"] = True
    started = pipeline_runner.start(payload)
    if not started:
        status = pipeline_runner.get_status()
        return {"status": "already_running", "logs_count": len(status["logs"])}
    return {"status": "started", "mode": "macro"}


@router.get("/llm-status")
def get_llm_status():
    """Проверяет наличие и доступность локального Antigravity CLI (`agy`)."""
    return check_agy_status()


@router.get("/status")
def get_pipeline_status(since: int = 0, lang: str = "ru"):
    status = pipeline_runner.get_status(since=since, lang=lang)
    conn = connect()
    try:
        status["provider_checks"] = get_provider_check_status(conn)
    finally:
        conn.close()
    return status


@router.get("/providers-status")
def get_providers_status():
    conn = connect()
    try:
        return {
            "provider_checks": get_provider_check_status(conn),
            "macro_settings": get_macro_settings(conn),
        }
    finally:
        conn.close()


@router.get("/macro-settings")
def read_macro_settings():
    conn = connect()
    try:
        return {
            "macro_settings": get_macro_settings(conn),
            "provider_checks": get_provider_check_status(conn),
        }
    finally:
        conn.close()


@router.put("/macro-settings")
def update_macro_settings(req: MacroSettingsRequest):
    conn = connect()
    try:
        saved = save_macro_settings(conn, req.model_dump())
        return {
            "status": "saved",
            "macro_settings": saved,
            "provider_checks": get_provider_check_status(conn),
        }
    finally:
        conn.close()


@router.get("/search-settings")
def read_search_settings():
    conn = connect()
    try:
        return {"search_settings": get_search_ui_settings(conn)}
    finally:
        conn.close()


@router.put("/search-settings")
def update_search_settings(req: SearchUiSettingsRequest):
    conn = connect()
    try:
        saved = save_search_ui_settings(conn, req.model_dump(exclude_none=True))
        return {"status": "saved", "search_settings": saved}
    finally:
        conn.close()


@router.post("/stop")
def stop_pipeline():
    stopped = pipeline_runner.stop()
    return {"status": "stopping" if stopped else "not_running"}


