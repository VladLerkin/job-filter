"""Роуты профиля кандидата, загрузки PDF-резюме и применения распознанных навыков."""
import logging
import re
import sqlite3
from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile

from job_filter import config
from job_filter.api.deps import get_db
from job_filter.api.schemas import (
    ApplyCVAnalysisRequest,
    CandidateProfileRequest,
    CreateResumeBackupRequest,
    ExportResumePdfRequest,
    SaveResumeProfileRequest,
)
from job_filter.llm.cv_analyzer import analyze_cv_text
from job_filter.models.resume_profile import PdfExportOptions, ResumeProfile
from job_filter.repositories import candidate_repo, skills_repo
from job_filter.services import ats_pdf_service, auto_apply_service, cv_service, resume_profile_service, skills_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/candidate", tags=["candidate"])


@router.get("")
def read_candidate_profile(conn: sqlite3.Connection = Depends(get_db)):
    return candidate_repo.get_settings(conn)


@router.put("")
def update_candidate_profile(
    body: CandidateProfileRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    return candidate_repo.save_settings(
        conn,
        body.profile_text,
        body.cv_text,
        body.geo_preferences,
        resume_profile=body.resume_profile,
        preserve_resume_profile=(body.resume_profile is None),
    )


def _resolve_resume_profile(conn: sqlite3.Connection, raw: dict | None) -> ResumeProfile:
    if raw is not None:
        return ResumeProfile.model_validate(raw)
    saved = candidate_repo.get_settings(conn).get("resume_profile")
    if not saved:
        raise HTTPException(status_code=404, detail="Структурированный профиль резюме ещё не заполнен")
    return ResumeProfile.model_validate(saved)


@router.put("/resume-profile")
def save_resume_profile(
    body: SaveResumeProfileRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    profile = ResumeProfile.model_validate(body.resume_profile)
    current = candidate_repo.get_settings(conn)

    new_cv_text = current["cv_text"]
    if body.sync_cv_text:
        new_cv_text = resume_profile_service.render_profile_markdown(profile)

    new_profile_text = current["profile_text"]
    if body.sync_profile_text and profile.summary.text.strip():
        headline = profile.summary.headline.strip()
        summary = profile.summary.text.strip()
        new_profile_text = f"{headline}\n\n{summary}" if headline else summary

    saved = candidate_repo.save_settings(
        conn,
        profile_text=new_profile_text,
        cv_text=new_cv_text,
        geo_preferences=current.get("geo_preferences"),
        resume_profile=profile.model_dump(),
        preserve_resume_profile=False,
    )
    ats_check = resume_profile_service.run_ats_preflight_check(profile)
    return {
        **saved,
        "ats_check": ats_check,
    }


@router.post("/resume-profile/skills-diff")
def calculate_resume_profile_skills_diff(
    body: ExportResumePdfRequest | None = None,
    conn: sqlite3.Connection = Depends(get_db),
):
    profile = _resolve_resume_profile(conn, body.resume_profile if body else None)
    return resume_profile_service.build_skills_diff_from_profile(conn, profile)


@router.post("/resume-profile/ats-check")
def check_resume_profile_ats(
    body: ExportResumePdfRequest | None = None,
    conn: sqlite3.Connection = Depends(get_db),
):
    profile = _resolve_resume_profile(conn, body.resume_profile if body else None)
    if body and body.export_options:
        profile.export_options = PdfExportOptions.model_validate(body.export_options)
    return resume_profile_service.run_ats_preflight_check(profile)


@router.post("/resume-profile/export-pdf")
def export_resume_profile_pdf(
    body: ExportResumePdfRequest | None = None,
    conn: sqlite3.Connection = Depends(get_db),
):
    profile = _resolve_resume_profile(conn, body.resume_profile if body else None)
    opts = (
        PdfExportOptions.model_validate(body.export_options)
        if (body and body.export_options)
        else profile.export_options
    )
    matrix = skills_repo.get_matrix(conn) if opts.group_skills_by_category else None
    pdf_bytes = ats_pdf_service.generate_ats_pdf(profile, options=opts, skills_matrix=matrix)

    raw_name = profile.personal.full_name.strip() or "Resume"
    safe_name = re.sub(r"[^A-Za-z0-9]+", "_", raw_name).strip("_") or "Resume"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}_CV.pdf"',
        },
    )


@router.post("/resume-profile/preview-ats-text")
def preview_resume_profile_ats_text(
    body: ExportResumePdfRequest | None = None,
    conn: sqlite3.Connection = Depends(get_db),
):
    profile = _resolve_resume_profile(conn, body.resume_profile if body else None)
    opts = (
        PdfExportOptions.model_validate(body.export_options)
        if (body and body.export_options)
        else profile.export_options
    )
    matrix = skills_repo.get_matrix(conn) if opts.group_skills_by_category else None
    pdf_bytes = ats_pdf_service.generate_ats_pdf(profile, options=opts, skills_matrix=matrix)
    raw_text = ats_pdf_service.extract_ats_preview_text(pdf_bytes)
    return {
        "raw_text": raw_text,
        "pdf_size_bytes": len(pdf_bytes),
    }


@router.get("/resume-profile/backups")
def list_resume_profile_backups(conn: sqlite3.Connection = Depends(get_db)):
    return {"backups": candidate_repo.list_resume_profile_backups(conn)}


@router.post("/resume-profile/backups")
def create_resume_profile_backup(
    body: CreateResumeBackupRequest | None = None,
    conn: sqlite3.Connection = Depends(get_db),
):
    profile = _resolve_resume_profile(conn, body.resume_profile if body else None)
    label = (body.label if body else "") or "Manual snapshot"
    backup = candidate_repo.create_resume_profile_backup(conn, profile.model_dump(), label=label)
    return backup


@router.post("/resume-profile/backups/{backup_id}/restore")
def restore_resume_profile_backup(
    backup_id: int,
    conn: sqlite3.Connection = Depends(get_db),
):
    target = candidate_repo.get_resume_profile_backup(conn, backup_id)
    if not target or not target.get("resume_profile"):
        raise HTTPException(status_code=404, detail="Версия резюме не найдена")

    current = candidate_repo.get_settings(conn)
    if current.get("resume_profile"):
        candidate_repo.create_resume_profile_backup(
            conn,
            current["resume_profile"],
            label=f"Auto-backup before restore (#{backup_id})",
        )

    restored_profile = ResumeProfile.model_validate(target["resume_profile"])
    saved = candidate_repo.save_settings(
        conn,
        profile_text=current.get("profile_text", ""),
        cv_text=current.get("cv_text", ""),
        geo_preferences=current.get("geo_preferences"),
        resume_profile=restored_profile.model_dump(),
        preserve_resume_profile=False,
    )
    ats_check = resume_profile_service.run_ats_preflight_check(restored_profile)
    return {
        **saved,
        "ats_check": ats_check,
        "restored_backup_id": backup_id,
    }


@router.post("/upload-cv-pdf")
async def upload_and_analyze_cv_pdf(
    file: UploadFile = File(...),
    model: str = config.DEFAULT_MODEL,
    conn: sqlite3.Connection = Depends(get_db),
):
    """Принимает файл PDF с резюме, извлекает текст и анализирует через LLM."""
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Поддерживаются только файлы в формате PDF (.pdf)")

    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="Загружен пустой файл")

    # Автоматически сохраняем этот PDF для повторного использования в Auto-Apply
    try:
        auto_apply_service.save_stored_apply_pdf(pdf_bytes, file.filename)
    except Exception as e:
        logger.warning("Не удалось сохранить PDF для Auto-Apply: %s", e)

    logger.info("PDF upload received: %s (%d bytes). Extracting text...", file.filename, len(pdf_bytes))

    try:
        raw_text = cv_service.extract_text_from_pdf_bytes(pdf_bytes)
    except Exception as e:
        logger.error("Failed to extract text from PDF %s: %s", file.filename, e)
        raise HTTPException(status_code=400, detail=str(e))

    logger.info("Extracted %d characters from PDF. Starting LLM analysis...", len(raw_text))

    matrix = skills_repo.get_matrix(conn)
    categories = matrix.get("categories", [])
    existing_skills = matrix.get("skills", [])
    effective_categories = cv_service.get_effective_categories(categories)

    try:
        parsed = analyze_cv_text(raw_text, effective_categories, model=model)
    except Exception as e:
        logger.error("LLM CV analysis failed: %s", e)
        raise HTTPException(status_code=500, detail=f"Ошибка ИИ-анализа резюме: {e}")

    diff = cv_service.compute_skills_diff(parsed.skills, existing_skills, effective_categories)
    new_c = sum(1 for s in diff if s["status"] == "new")
    upd_c = sum(1 for s in diff if s["status"] == "updated")
    unch_c = sum(1 for s in diff if s["status"] == "unchanged")
    logger.info("CV analysis complete: %d skills in diff (new: %d, updated: %d, unchanged: %d)", len(diff), new_c, upd_c, unch_c)

    return {
        "raw_text_length": len(raw_text),
        "filename": file.filename,
        "structured_cv": parsed.structured_cv_markdown,
        "candidate_summary": parsed.candidate_summary,
        "total_years_experience": parsed.total_years_experience,
        "skills_diff": diff,
        "available_categories": effective_categories,
        "resume_profile": parsed.resume_profile,
    }


@router.post("/apply-cv-analysis")
def apply_cv_analysis(
    body: ApplyCVAnalysisRequest,
    conn: sqlite3.Connection = Depends(get_db),
):
    cabinet_updated = False
    backup_created_id: int | None = None
    if body.update_resume_cabinet and body.resume_profile:
        current = candidate_repo.get_settings(conn)
        existing_rp = current.get("resume_profile")
        if existing_rp:
            b = candidate_repo.create_resume_profile_backup(
                conn,
                existing_rp,
                label=body.backup_label or "Auto-backup before PDF upload",
            )
            backup_created_id = b["backup_id"]
        new_rp = ResumeProfile.model_validate(body.resume_profile)
        if existing_rp and isinstance(existing_rp, dict) and existing_rp.get("export_options"):
            try:
                new_rp.export_options = PdfExportOptions.model_validate(existing_rp["export_options"])
            except Exception:
                pass
        candidate_repo.save_settings(
            conn,
            profile_text=current.get("profile_text", ""),
            cv_text=current.get("cv_text", ""),
            geo_preferences=current.get("geo_preferences"),
            resume_profile=new_rp.model_dump(),
            preserve_resume_profile=False,
        )
        cabinet_updated = True

    skills_applied, cv_updated = cv_service.apply_cv_analysis(
        conn,
        update_cv_text=body.update_cv_text,
        structured_cv=body.structured_cv,
        update_profile_text=body.update_profile_text,
        candidate_summary=body.candidate_summary,
        apply_skills=body.apply_skills,
        skills_to_apply=body.skills_to_apply,
    )
    rescored = 0
    if body.rescore_jobs:
        rescored = skills_service.rescore_all_jobs(conn)

    return {
        "status": "ok",
        "cv_updated": cv_updated,
        "cabinet_updated": cabinet_updated,
        "backup_created_id": backup_created_id,
        "skills_applied": skills_applied,
        "rescored": rescored,
    }


@router.get("/apply-pdf")
def get_apply_resume_pdf_info():
    """Метаданные сохранённого PDF-резюме для авто-откликов."""
    return auto_apply_service.get_stored_apply_pdf_info()


@router.post("/apply-pdf")
async def upload_apply_resume_pdf(file: UploadFile = File(...)):
    """Загружает и сохраняет PDF-резюме на диск для повторного использования в job-auto-applier."""
    content = await file.read()
    try:
        return auto_apply_service.save_stored_apply_pdf(content, file.filename)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/apply-pdf")
def delete_apply_resume_pdf():
    """Удаляет сохранённый PDF-резюме для авто-откликов."""
    return auto_apply_service.delete_stored_apply_pdf()


