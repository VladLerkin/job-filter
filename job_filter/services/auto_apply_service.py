"""Интеграция с локальным сервером job-auto-applier и хранение PDF-резюме для откликов."""
from __future__ import annotations

import atexit
import base64
import json
import logging
import os
import re
import shutil
import signal
import sqlite3
import subprocess
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from job_filter import config
from job_filter.repositories import candidate_repo, jobs_repo
from job_filter.services import jobs_service

logger = logging.getLogger(__name__)
_autostart_lock = threading.Lock()
_spawned_applier_proc: subprocess.Popen | None = None


def shutdown_spawned_applier() -> None:
    """Останавливает процесс job-auto-applier и его дочерние процессы (Chrome), если он был запущен этим job-filter."""
    global _spawned_applier_proc
    proc = _spawned_applier_proc
    _spawned_applier_proc = None
    if proc is None or proc.poll() is not None:
        return
    try:
        logger.info("Остановка фонового job-auto-applier (PID %s)...", proc.pid)
        if os.name != "nt":
            try:
                os.killpg(proc.pid, signal.SIGTERM)
            except ProcessLookupError:
                return
            except Exception:
                proc.terminate()
        else:
            proc.terminate()

        try:
            proc.wait(timeout=3.0)
        except subprocess.TimeoutExpired:
            if os.name != "nt":
                try:
                    os.killpg(proc.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                except Exception:
                    proc.kill()
            else:
                proc.kill()
    except Exception as e:
        logger.warning("Не удалось остановить job-auto-applier: %s", e)


atexit.register(shutdown_spawned_applier)


def _resolve_applier_agent_dir() -> Path | None:
    """Находит каталог agent-server у job-auto-applier для автозапуска."""
    candidates = [
        config.AUTO_APPLIER_DIR / "agent-server",
        config.AUTO_APPLIER_DIR,
        Path.home() / "IdeaProjects" / "job-auto-applier" / "agent-server",
    ]
    for cand in candidates:
        if (cand / "src" / "server.js").is_file():
            return cand
    return None


def _is_applier_healthy(timeout: float = 1.5) -> dict | None:
    try:
        code, data = _http_json("GET", f"{config.AUTO_APPLIER_URL}/health", timeout=timeout)
        if code == 200 and data.get("ok"):
            return data
    except AutoApplyError:
        pass
    return None


def ensure_applier_running(wait_timeout: float = 20.0) -> dict:
    """Гарантирует, что локальный сервер job-auto-applier запущен. При необходимости стартует его сам."""
    health = _is_applier_healthy(timeout=1.5)
    if health:
        return {"started": False, "health": health}

    with _autostart_lock:
        health = _is_applier_healthy(timeout=1.5)
        if health:
            return {"started": False, "health": health}

        agent_dir = _resolve_applier_agent_dir()
        if not agent_dir:
            raise AutoApplyError(
                f"job-auto-applier не запущен и не найден на диске (проверено: {config.AUTO_APPLIER_DIR}). "
                "Задай JOB_AUTO_APPLIER_DIR или запусти Start Agent.command вручную.",
                status_code=503,
            )

        node_bin = shutil.which("node") or "/usr/local/bin/node"
        if not shutil.which(node_bin) and not Path(node_bin).is_file():
            raise AutoApplyError(
                "Не найден Node.js (node) для автозапуска job-auto-applier.",
                status_code=503,
            )

        global _spawned_applier_proc
        log_path = agent_dir / "agent_autostart.log"
        logger.info("Автозапуск job-auto-applier: %s src/server.js (cwd=%s)", node_bin, agent_dir)
        log_file = open(log_path, "ab")
        try:
            popen_kwargs: dict = {
                "cwd": str(agent_dir),
                "stdin": subprocess.DEVNULL,
                "stdout": log_file,
                "stderr": subprocess.STDOUT,
                "env": os.environ.copy(),
            }
            if os.name == "nt":
                popen_kwargs["creationflags"] = (
                    subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP
                )
            else:
                popen_kwargs["start_new_session"] = True
            _spawned_applier_proc = subprocess.Popen([node_bin, "src/server.js"], **popen_kwargs)
        finally:
            log_file.close()

        deadline = time.monotonic() + max(5.0, wait_timeout)
        while time.monotonic() < deadline:
            time.sleep(0.5)
            health = _is_applier_healthy(timeout=1.5)
            if health:
                # Даём 2.5 сек., чтобы startDedicatedBrowser() поднял Chrome с портом 9222
                time.sleep(2.5)
                return {"started": True, "health": health}

        raise AutoApplyError(
            f"job-auto-applier не ответил за {int(wait_timeout)}с после автозапуска. "
            f"Подробности в {log_path}.",
            status_code=503,
        )


class AutoApplyError(RuntimeError):
    """Ошибка взаимодействия с локальным сервером job-auto-applier."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def _sanitize_pdf_filename(filename: str | None) -> str:
    base = Path(filename or "resume.pdf").name.strip()
    safe = re.sub(r"[^A-Za-z0-9._-]+", "_", base).strip("._") or "resume.pdf"
    if not safe.lower().endswith(".pdf"):
        safe += ".pdf"
    return safe


def get_stored_apply_pdf_info() -> dict:
    """Возвращает метаданные сохранённого PDF-резюме для авто-откликов."""
    pdf_path = config.APPLY_RESUME_PDF_PATH
    meta_path = config.APPLY_RESUME_META_PATH
    if not pdf_path.is_file():
        return {"exists": False, "filename": None, "size_bytes": 0, "updated_at": None}

    meta: dict = {}
    if meta_path.is_file():
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except Exception:
            meta = {}

    stat = pdf_path.stat()
    return {
        "exists": True,
        "filename": meta.get("filename") or "resume.pdf",
        "size_bytes": stat.st_size,
        "updated_at": meta.get("updated_at")
        or datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
    }


def save_stored_apply_pdf(pdf_bytes: bytes, filename: str | None = None) -> dict:
    """Сохраняет загруженный вручную PDF на диск для повторного использования в авто-откликах."""
    if not pdf_bytes or not pdf_bytes.lstrip().startswith(b"%PDF"):
        raise ValueError("Файл не является корректным PDF")

    safe_name = _sanitize_pdf_filename(filename)
    config.APPLY_RESUME_PDF_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.APPLY_RESUME_PDF_PATH.write_bytes(pdf_bytes)

    meta = {
        "filename": safe_name,
        "size_bytes": len(pdf_bytes),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    config.APPLY_RESUME_META_PATH.write_text(
        json.dumps(meta, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return {"exists": True, **meta}


def delete_stored_apply_pdf() -> dict:
    """Удаляет сохранённый PDF для авто-откликов."""
    for p in (config.APPLY_RESUME_PDF_PATH, config.APPLY_RESUME_META_PATH):
        try:
            if p.is_file():
                p.unlink()
        except OSError:
            pass
    return {"exists": False, "filename": None, "size_bytes": 0, "updated_at": None}


def _http_json(method: str, url: str, payload: dict | None = None, timeout: float = 5.0) -> tuple[int, dict]:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={"Content-Type": "application/json"} if data is not None else {},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            return resp.status, (json.loads(raw) if raw.strip() else {})
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw) if raw.strip() else {}
        except Exception:
            parsed = {"error": raw or str(e)}
        return e.code, parsed
    except urllib.error.URLError as e:
        raise AutoApplyError(
            f"job-auto-applier недоступен по адресу {config.AUTO_APPLIER_URL} ({e.reason}). "
            "Запусти сервер job-auto-applier (Start Agent.command).",
            status_code=503,
        )
    except TimeoutError:
        raise AutoApplyError(
            f"Превышено время ожидания ответа от job-auto-applier ({timeout}s).",
            status_code=504,
        )


def get_applier_status() -> dict:
    """Проверяет доступность job-auto-applier, текущий статус заполнения и наличие PDF."""
    pdf_info = get_stored_apply_pdf_info()
    can_autostart = _resolve_applier_agent_dir() is not None
    data = _is_applier_healthy(timeout=1.5)
    if data:
        return {
            "online": True,
            "can_autostart": can_autostart,
            "url": config.AUTO_APPLIER_URL,
            "is_filling": bool(data.get("isFilling", False)),
            "current_step": int(data.get("currentStep", 0)),
            "total_steps": int(data.get("totalSteps", 0)),
            "apply_pdf": pdf_info,
        }
    return {
        "online": False,
        "can_autostart": can_autostart,
        "url": config.AUTO_APPLIER_URL,
        "is_filling": False,
        "current_step": 0,
        "total_steps": 0,
        "apply_pdf": pdf_info,
    }


def stop_auto_apply() -> dict:
    """Останавливает текущее заполнение в job-auto-applier."""
    code, data = _http_json("POST", f"{config.AUTO_APPLIER_URL}/stop", payload={}, timeout=5.0)
    if code >= 400:
        raise AutoApplyError(data.get("error") or f"HTTP {code}", status_code=code)
    return data


def trigger_auto_apply(
    conn: sqlite3.Connection,
    job_id: str,
    *,
    auto_submit: bool = False,
    max_passes: int = 2,
    provider: str = "agy",
    agy_model: str | None = None,
) -> dict:
    """Отправляет вакансию и данные кандидата из job-filter в job-auto-applier."""
    job = jobs_repo.get_job(conn, job_id)
    if not job:
        raise AutoApplyError("Вакансия не найдена", status_code=404)

    target_url = (job.get("apply_url") or job.get("url") or "").strip()
    if not target_url or not target_url.lower().startswith(("http://", "https://")):
        raise AutoApplyError("У вакансии отсутствует корректная ссылка для отклика", status_code=400)

    settings = candidate_repo.get_settings(conn)
    cv_text = (settings.get("cv_text") or "").strip()
    profile_text = (settings.get("profile_text") or "").strip()
    if not cv_text:
        raise AutoApplyError(
            "В job-filter не заполнен текст резюме (CV). Заполни его во вкладке Профиль / Резюме.",
            status_code=400,
        )

    cv_pdf_base64: str | None = None
    cv_pdf_name: str | None = None
    pdf_info = get_stored_apply_pdf_info()

    # Если PDF ещё не сохранён на диске, но в Кабинете резюме уже есть структурированный профиль —
    # один раз генерируем и кэшируем его в apply_resume.pdf, чтобы дальше переиспользовать мгновенно.
    if not pdf_info["exists"] and settings.get("resume_profile"):
        try:
            from job_filter.models.resume_profile import ResumeProfile
            from job_filter.repositories import skills_repo
            from job_filter.services import ats_pdf_service

            profile = ResumeProfile.model_validate(settings["resume_profile"])
            opts = profile.export_options
            matrix = skills_repo.get_matrix(conn) if opts.group_skills_by_category else None
            generated_bytes = ats_pdf_service.generate_ats_pdf(profile, options=opts, skills_matrix=matrix)
            raw_name = (profile.personal.full_name or "").strip() or "Resume"
            safe_name = re.sub(r"[^A-Za-z0-9]+", "_", raw_name).strip("_") or "Resume"
            pdf_info = save_stored_apply_pdf(generated_bytes, f"{safe_name}_CV.pdf")
            logger.info("Сгенерирован и закэширован PDF из Кабинета резюме: %s", pdf_info["filename"])
        except Exception as e:
            logger.warning("Не удалось авто-сгенерировать PDF из Кабинета резюме: %s", e)

    if pdf_info["exists"]:
        try:
            cv_pdf_base64 = base64.b64encode(config.APPLY_RESUME_PDF_PATH.read_bytes()).decode("ascii")
            cv_pdf_name = pdf_info["filename"]
        except OSError as e:
            logger.warning("Не удалось прочитать сохранённый PDF для авто-отклика: %s", e)

    jobs_service.record_opened(conn, job_id)
    ensure_applier_running()

    payload = {
        "url": target_url,
        "cvText": cv_text,
        "profileText": profile_text,
        "cvPdfBase64": cv_pdf_base64,
        "cvPdfName": cv_pdf_name,
        "provider": provider or "agy",
        "agyModel": agy_model or config.DEFAULT_MODEL,
        "autoSubmit": bool(auto_submit),
        "maxPasses": max(1, min(3, int(max_passes))),
        "jobId": job_id,
        "jobTitle": job.get("title") or "",
        "company": job.get("company") or "",
    }

    code, data = _http_json(
        "POST",
        f"{config.AUTO_APPLIER_URL}/apply",
        payload=payload,
        timeout=float(config.AUTO_APPLIER_TIMEOUT_SEC),
    )

    if code >= 400 or not data.get("success", False):
        err_msg = data.get("error") or data.get("message") or f"Auto-applier HTTP {code}"
        if "9222" in str(err_msg) and _spawned_applier_proc is not None:
            logger.warning(
                "Chrome на порту 9222 недоступен — перезапускаем job-auto-applier и повторяем отклик..."
            )
            shutdown_spawned_applier()
            ensure_applier_running()
            code, data = _http_json(
                "POST",
                f"{config.AUTO_APPLIER_URL}/apply",
                payload=payload,
                timeout=float(config.AUTO_APPLIER_TIMEOUT_SEC),
            )

    if code >= 400 or not data.get("success", False):
        err_msg = data.get("error") or data.get("message") or f"Auto-applier HTTP {code}"
        raise AutoApplyError(err_msg, status_code=code if code >= 400 else 502)

    status = data.get("status") or "needs_review"
    marked_applied = False
    marked_closed = False
    marked_location_rejected = False
    closed_reason = data.get("closedReason")
    location_reason = data.get("locationReason")
    if status == "submitted":
        marked_applied = jobs_service.update_status(conn, job_id, "applied")
    elif status == "closed":
        reason_text = (
            f"Вакансия уже закрыта / недоступна ({closed_reason})"
            if closed_reason
            else "Вакансия уже закрыта / недоступна"
        )
        marked_closed = jobs_service.update_status(
            conn,
            job_id,
            "rejected",
            user_reject_reason=reason_text,
        )
    elif status == "location_restricted":
        reason_text = (
            f"Не подходит локация / гражданство / только определенные страны ({location_reason})"
            if location_reason
            else "Не подходит локация / гражданство / только определенные страны"
        )
        marked_location_rejected = jobs_service.update_status(
            conn,
            job_id,
            "rejected",
            user_reject_reason=reason_text,
        )

    return {
        "job_id": job_id,
        "status": status,
        "marked_applied": marked_applied,
        "marked_closed": marked_closed,
        "marked_location_rejected": marked_location_rejected,
        "closed_reason": closed_reason,
        "location_reason": location_reason,
        "passes": data.get("passes", 1),
        "blocker": data.get("blocker"),
        "missing_required": data.get("missingRequired", []),
        "validation_errors": data.get("validationErrors", []),
        "page_url": data.get("pageUrl") or target_url,
        "message": data.get("message") or "",
        "used_pdf": cv_pdf_name,
    }
