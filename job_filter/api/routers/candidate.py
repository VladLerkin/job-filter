"""Роуты профиля кандидата (базовый текст профиля, CV и гео-настройки)."""
import sqlite3
from fastapi import APIRouter, Depends

from job_filter.api.deps import get_db
from job_filter.api.schemas import CandidateProfileRequest
from job_filter.repositories import candidate_repo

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
