"""Тесты структурированного профиля резюме, расчёта стажа, ATS-проверки и экспорта PDF."""
import sqlite3
from datetime import date

from fastapi.testclient import TestClient

from job_filter.api.app import create_app
from job_filter.api.deps import get_db
from job_filter.db.schema import apply_schema, seed_initial_data
from job_filter.models.resume_profile import (
    CertificationItem,
    EducationItem,
    ExperienceItem,
    LanguageItem,
    PdfExportOptions,
    PersonalInfo,
    ResumeProfile,
    SummaryInfo,
)
from job_filter.services import ats_pdf_service, resume_profile_service


def _make_memory_db() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    conn.row_factory = sqlite3.Row
    apply_schema(conn)
    seed_initial_data(conn)
    return conn


def _sample_profile() -> ResumeProfile:
    return ResumeProfile(
        personal=PersonalInfo(
            full_name="Vladislav Iarygin",
            position="AI Agentic and Software Engineer",
            location="Tbilisi, Georgia",
            relocation_note="open to relocation",
            email="vladlerkin@gmail.com",
            phone="+995 598 147 619",
            telegram="@domfindus",
            linkedin="https://www.linkedin.com/in/iarygin-vladislav",
            github="https://github.com/VladLerkin",
            portfolio="https://vladlerkin.github.io",
        ),
        summary=SummaryInfo(
            headline="Senior Software Engineer | AI Agentic Engineer",
            text="Backend engineer with 8+ years of experience building scalable microservices and multi-agent AI systems.",
        ),
        skills=["Kotlin", "Python", "LangGraph", "Kafka", "Rust"],
        experience=[
            ExperienceItem(
                id="exp1",
                role="Independent AI Engineer",
                company="Open-Source Projects",
                employment_type="Project work",
                location="Remote",
                start_date="2025-07",
                end_date="2026-06",
                is_current=False,
                bullets=["Architected a multi-agent system using Python and LangGraph."],
                tech_stack=["Python", "LangGraph", "Kotlin"],
            ),
            ExperienceItem(
                id="exp2",
                role="Senior Software Engineer",
                company="Raiffeisenbank",
                company_description="Top-tier FinTech bank",
                employment_type="Full-time",
                location="Remote",
                start_date="2023-01",
                end_date="2025-12",
                is_current=False,
                bullets=["Designed external OpenAPI for brokerage statements using Kotlin and Kafka."],
                tech_stack=["Kotlin", "Kafka", "PostgreSQL"],
            ),
        ],
        education=[
            EducationItem(
                id="edu1",
                degree="Computer Engineering",
                institution="MIEM",
                location="Moscow",
                start_year="1994",
                end_year="2000",
            )
        ],
        certifications=[
            CertificationItem(
                id="cert1",
                name="AWS Training for Developers",
                date_range="Feb 2026",
                url="https://example.com/cert",
            )
        ],
        languages=[
            LanguageItem(id="lang1", language="English", level="B2 (Intermediate)"),
        ],
        export_options=PdfExportOptions(include_experience_tech_stack=True),
    )


def test_merge_intervals_and_skill_years():
    profile = _sample_profile()
    # Kotlin appears in 2023-01..2025-12 (36m) AND 2025-07..2026-06 (12m, overlapping 6m)
    # Merged interval is 2023-01..2026-06 = 42 months = 3.5 years!
    items, sources = resume_profile_service.calculate_skill_experience(
        profile, existing_skills=[], as_of=date(2026, 12, 23)
    )
    by_id = {i.skill_id: i for i in items}
    assert by_id["kotlin"].years_experience == 3.5
    assert by_id["python"].years_experience == 1.0
    assert by_id["kafka"].years_experience == 3.0
    # Rust is only in general skills, not in any experience tech_stack
    assert by_id["rust"].years_experience == 0.5
    assert len(sources["kotlin"]) == 2
    assert sources["rust"] == []


def test_ats_preflight_flags_unbacked_skills():
    profile = _sample_profile()
    report = resume_profile_service.run_ats_preflight_check(profile)
    assert "Rust" in report["unbacked_skills"]
    assert "Kotlin" not in report["unbacked_skills"]
    assert 0 <= report["score"] <= 100


def test_generate_ats_pdf_includes_or_hides_tech_stack():
    profile = _sample_profile()

    pdf_with_stack = ats_pdf_service.generate_ats_pdf(
        profile, options=PdfExportOptions(include_experience_tech_stack=True)
    )
    assert pdf_with_stack.startswith(b"%PDF")
    text_with = ats_pdf_service.extract_ats_preview_text(pdf_with_stack)
    assert "Vladislav Iarygin" in text_with
    assert "EXPERIENCE" in text_with
    assert "Tech Stack:" in text_with
    assert "PostgreSQL" in text_with

    pdf_without_stack = ats_pdf_service.generate_ats_pdf(
        profile, options=PdfExportOptions(include_experience_tech_stack=False)
    )
    text_without = ats_pdf_service.extract_ats_preview_text(pdf_without_stack)
    assert "Tech Stack:" not in text_without


def test_resume_profile_api_endpoints():
    conn = _make_memory_db()
    app = create_app()

    def _override_db():
        yield conn

    app.dependency_overrides[get_db] = _override_db
    client = TestClient(app)

    profile_dict = _sample_profile().model_dump()

    # Save structured profile
    resp = client.put(
        "/api/candidate/resume-profile",
        json={"resume_profile": profile_dict, "sync_cv_text": True},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["resume_profile"]["personal"]["full_name"] == "Vladislav Iarygin"
    assert "## Experience" in data["cv_text"]
    assert "**Tech Stack:**" in data["cv_text"]
    assert "ats_check" in data

    # Deterministic skills diff
    diff_resp = client.post("/api/candidate/resume-profile/skills-diff", json={})
    assert diff_resp.status_code == 200
    diff_data = diff_resp.json()
    assert diff_data["total_extracted"] >= 5
    assert any(s["skill_id"] == "kotlin" for s in diff_data["skills_diff"])

    # Applying diff directly (using new_years/new_points) must persist non-zero years_experience
    apply_resp = client.post(
        "/api/candidate/apply-cv-analysis",
        json={
            "update_cv_text": False,
            "structured_cv": "",
            "update_profile_text": False,
            "candidate_summary": "",
            "apply_skills": True,
            "skills_to_apply": diff_data["skills_diff"],
            "rescore_jobs": False,
        },
    )
    assert apply_resp.status_code == 200
    assert apply_resp.json()["skills_applied"] >= 5
    matrix_resp = client.get("/api/skills/matrix")
    assert matrix_resp.status_code == 200
    skills_by_id = {s["skill_id"]: s for s in matrix_resp.json()["skills"]}
    assert skills_by_id["kotlin"]["years_experience"] == 3.5
    assert skills_by_id["kotlin"]["weight_points"] > 0
    assert skills_by_id["kafka"]["years_experience"] == 3.0

    # Export ATS PDF
    pdf_resp = client.post("/api/candidate/resume-profile/export-pdf", json={})
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.headers["content-disposition"] == 'attachment; filename="Vladislav_Iarygin_CV.pdf"'
    assert pdf_resp.content.startswith(b"%PDF")

    # Preview raw ATS text
    prev_resp = client.post("/api/candidate/resume-profile/preview-ats-text", json={})
    assert prev_resp.status_code == 200
    assert "Vladislav Iarygin" in prev_resp.json()["raw_text"]

    # Manual snapshot backup
    snap_resp = client.post(
        "/api/candidate/resume-profile/backups",
        json={"label": "Baseline v1"},
    )
    assert snap_resp.status_code == 200
    snap_id = snap_resp.json()["backup_id"]

    # Apply PDF analysis with update_resume_cabinet=True auto-creates a backup first
    updated_profile = _sample_profile().model_dump()
    updated_profile["personal"]["position"] = "Staff AI Architect"
    apply_cabinet_resp = client.post(
        "/api/candidate/apply-cv-analysis",
        json={
            "update_cv_text": False,
            "structured_cv": "",
            "update_profile_text": False,
            "candidate_summary": "",
            "apply_skills": False,
            "skills_to_apply": [],
            "rescore_jobs": False,
            "update_resume_cabinet": True,
            "resume_profile": updated_profile,
            "backup_label": "Auto-backup before PDF: test.pdf",
        },
    )
    assert apply_cabinet_resp.status_code == 200
    assert apply_cabinet_resp.json()["cabinet_updated"] is True
    assert apply_cabinet_resp.json()["backup_created_id"] is not None

    # List backups should contain both snapshots
    list_resp = client.get("/api/candidate/resume-profile/backups")
    assert list_resp.status_code == 200
    backups = list_resp.json()["backups"]
    assert len(backups) == 2

    # Restoring Baseline v1 restores original position and auto-backs up Staff AI Architect
    restore_resp = client.post(f"/api/candidate/resume-profile/backups/{snap_id}/restore")
    assert restore_resp.status_code == 200
    assert restore_resp.json()["resume_profile"]["personal"]["position"] == "AI Agentic and Software Engineer"
    assert len(client.get("/api/candidate/resume-profile/backups").json()["backups"]) == 3
