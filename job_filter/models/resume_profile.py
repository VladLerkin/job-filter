"""Pydantic-модели структурированного профиля резюме (личный кабинет + ATS PDF экспорт)."""
from __future__ import annotations

import uuid
from pydantic import BaseModel, Field


def _new_id() -> str:
    return uuid.uuid4().hex[:10]


class PersonalInfo(BaseModel):
    full_name: str = ""
    position: str = ""
    location: str = ""
    relocation_note: str = ""
    email: str = ""
    phone: str = ""
    telegram: str = ""
    linkedin: str = ""
    github: str = ""
    portfolio: str = ""


class SummaryInfo(BaseModel):
    headline: str = ""
    text: str = ""


class ExperienceItem(BaseModel):
    id: str = Field(default_factory=_new_id)
    role: str = ""
    company: str = ""
    company_description: str = ""
    company_url: str = ""
    employment_type: str = "Full-time"
    location: str = ""
    start_date: str = ""  # YYYY-MM or YYYY
    end_date: str = ""  # YYYY-MM, YYYY, or "" when is_current=True
    is_current: bool = False
    intro: str = ""
    bullets: list[str] = Field(default_factory=list)
    tech_stack: list[str] = Field(default_factory=list)


class ProjectItem(BaseModel):
    id: str = Field(default_factory=_new_id)
    name: str = ""
    url: str = ""
    description: str = ""
    tech_stack: list[str] = Field(default_factory=list)


class EducationItem(BaseModel):
    id: str = Field(default_factory=_new_id)
    degree: str = ""
    institution: str = ""
    location: str = ""
    start_year: str = ""
    end_year: str = ""


class CertificationItem(BaseModel):
    id: str = Field(default_factory=_new_id)
    name: str = ""
    date_range: str = ""
    url: str = ""


class LanguageItem(BaseModel):
    id: str = Field(default_factory=_new_id)
    language: str = ""
    level: str = ""


class PdfExportOptions(BaseModel):
    include_summary: bool = True
    include_experience_tech_stack: bool = True
    include_company_description: bool = True
    include_skills: bool = True
    group_skills_by_category: bool = False
    include_projects: bool = True
    include_languages: bool = True
    include_education: bool = True
    include_certifications: bool = True


class ResumeProfile(BaseModel):
    personal: PersonalInfo = Field(default_factory=PersonalInfo)
    summary: SummaryInfo = Field(default_factory=SummaryInfo)
    skills: list[str] = Field(default_factory=list)
    experience: list[ExperienceItem] = Field(default_factory=list)
    projects: list[ProjectItem] = Field(default_factory=list)
    education: list[EducationItem] = Field(default_factory=list)
    certifications: list[CertificationItem] = Field(default_factory=list)
    languages: list[LanguageItem] = Field(default_factory=list)
    export_options: PdfExportOptions = Field(default_factory=PdfExportOptions)
