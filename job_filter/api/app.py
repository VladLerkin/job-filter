"""Инициализация приложения FastAPI, мидлварей, CORS и подключение роутеров."""
from contextlib import asynccontextmanager
import os
import signal
import threading
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from job_filter import config
from job_filter.api.routers import (
    auto_apply,
    blacklist,
    candidate,
    freehire,
    hirify,
    jobs,
    pipeline,
    resume,
    skills,
    tracker,
    ui,
)
from job_filter.db.connection import init_db
from job_filter.logging_setup import setup_logging
from job_filter.services import auto_apply_service


def _install_sighup_handler() -> None:
    """На macOS/Linux переводит SIGHUP (закрытие окна терминала) в graceful shutdown с остановкой дочерних процессов."""
    if not hasattr(signal, "SIGHUP"):
        return
    if threading.current_thread() is not threading.main_thread():
        return

    def _on_sighup(_signum, _frame):
        auto_apply_service.shutdown_spawned_applier()
        os.kill(os.getpid(), signal.SIGTERM)

    try:
        signal.signal(signal.SIGHUP, _on_sighup)
    except Exception:
        pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_logging()
    init_db()
    _install_sighup_handler()
    try:
        yield
    finally:
        auto_apply_service.shutdown_spawned_applier()


def create_app() -> FastAPI:
    app = FastAPI(title="Job Filter", lifespan=lifespan)

    v2_assets_dir = config.FRONTEND_DIST_DIR / "assets"
    if v2_assets_dir.is_dir():
        app.mount("/v2/assets", StaticFiles(directory=str(v2_assets_dir)), name="v2_assets")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def allow_private_network_middleware(request: Request, call_next):
        if request.method == "OPTIONS" and request.headers.get("access-control-request-private-network") == "true":
            resp = Response(status_code=204)
            resp.headers["Access-Control-Allow-Origin"] = "*"
            resp.headers["Access-Control-Allow-Methods"] = "*"
            resp.headers["Access-Control-Allow-Headers"] = "*"
            resp.headers["Access-Control-Allow-Private-Network"] = "true"
            return resp
        response = await call_next(request)
        response.headers["Access-Control-Allow-Private-Network"] = "true"
        return response

    app.include_router(ui.router)
    app.include_router(pipeline.router)
    app.include_router(tracker.router)
    app.include_router(auto_apply.router)
    app.include_router(jobs.router)
    app.include_router(skills.router)
    app.include_router(candidate.router)
    app.include_router(resume.router)
    app.include_router(blacklist.router)
    app.include_router(hirify.router)
    app.include_router(freehire.router)

    return app


app = create_app()
