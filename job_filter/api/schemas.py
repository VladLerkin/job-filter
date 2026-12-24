"""Pydantic-схемы входящих HTTP-запросов API."""
from typing import Literal
from pydantic import BaseModel, Field

from job_filter import config


class RunPipelineRequest(BaseModel):
    search_terms: list[str] = Field(default_factory=lambda: list(config.DEFAULT_SEARCH_TERMS))
    site_names: list[str] = ["linkedin"]
    location: str = "EMEA"
    country_indeed: str = "uk"
    results_wanted: int = 50
    hours_old: int = 4
    easy_apply: bool = False
    llm_model: str = config.DEFAULT_MODEL
    llm_limit: int = 50
    enrich_only: bool = False
    hirify_mode: Literal["feeds", "custom"] = "feeds"
    hirify_feed_id: int | str | None = None
    freehire_facets: dict | None = None


class UpdateStatusRequest(BaseModel):
    user_status: Literal["new", "applied", "saved", "hidden", "rejected"]
    user_reject_reason: str | None = None


ApplicationStageLiteral = Literal[
    "applied",
    "confirmed",
    "ai_interview",
    "hr_interview",
    "interview",
    "test_task",
    "tech_interview",
    "final_interview",
    "offer",
    "no_response",
    "rejected_by_company",
]


class InterviewPlanStep(BaseModel):
    stage: str = "custom"
    title: str = ""
    status: Literal["planned", "scheduled", "awaiting_feedback", "passed", "failed", "skipped"] = "planned"
    date: str | None = None
    follow_up_date: str | None = None
    contact: str | None = None
    notes: str | None = None


class UpdateApplicationStageRequest(BaseModel):
    application_stage: ApplicationStageLiteral
    company_reject_reason: str | None = None
    application_email_url: str | None = None
    applied_at: str | None = None
    expected_salary: str | None = None
    personal_notes: str | None = None
    recruiter_contact: str | None = None
    apply_url: str | None = None
    work_type: Literal["remote", "hybrid", "onsite", ""] | None = None
    follow_up_date: str | None = None
    follow_up_contact: str | None = None
    rejected_after_stage: str | None = None
    interview_plan: list[InterviewPlanStep] | None = None


class CreateManualApplicationRequest(BaseModel):
    title: str = Field(..., min_length=1)
    company: str = ""
    applied_at: str | None = None
    application_stage: ApplicationStageLiteral = "applied"
    url: str | None = None
    apply_url: str | None = None
    site: str = "manual"
    work_type: Literal["remote", "hybrid", "onsite", ""] | None = None
    expected_salary: str | None = None
    company_reject_reason: str | None = None
    personal_notes: str | None = None
    recruiter_contact: str | None = None
    application_email_url: str | None = None
    follow_up_date: str | None = None
    follow_up_contact: str | None = None
    rejected_after_stage: str | None = None
    interview_plan: list[InterviewPlanStep] | None = None


class SyncTrackerRequest(BaseModel):
    report_text: str | None = None
    skill_name: str = "@job-application-tracker"
    apply_updates: bool = True


class SyncGmailTrackerRequest(BaseModel):
    days: int = 30
    apply_updates: bool = True


class DiscoveredApplicationItem(BaseModel):
    company: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    stage: ApplicationStageLiteral = "confirmed"
    reason: str | None = None
    email_url: str | None = None
    email_subject: str | None = None
    applied_at: str | None = None
    existing_job_id: str | None = None


class ApproveDiscoveredApplicationsRequest(BaseModel):
    items: list[DiscoveredApplicationItem] = Field(default_factory=list)


class CandidateProfileRequest(BaseModel):
    profile_text: str = ""
    cv_text: str = ""
    geo_preferences: dict | None = None
    resume_profile: dict | None = None


class SaveResumeProfileRequest(BaseModel):
    resume_profile: dict
    sync_cv_text: bool = True
    sync_profile_text: bool = False


class ExportResumePdfRequest(BaseModel):
    resume_profile: dict | None = None
    export_options: dict | None = None


class SkillCategoryRequest(BaseModel):
    category_id: str
    title: str
    multiplier: float = 2.0
    max_points: int = 30
    sort_order: int = 0


class CandidateSkillRequest(BaseModel):
    skill_id: str
    category_id: str
    name: str
    years_experience: float = 0.0
    weight_points: int | None = None
    is_primary: bool = False
    aliases: list[str] = []
    last_used_year: int | None = None


class RecencyTierRequest(BaseModel):
    max_years_ago: int = Field(..., ge=0, le=50)
    multiplier: float = Field(..., ge=0.0, le=2.0)


class RecencyConfigRequest(BaseModel):
    enabled: bool = True
    tiers: list[RecencyTierRequest] = Field(default_factory=list)
    older_multiplier: float = Field(0.25, ge=0.0, le=2.0)


class ApplyCVAnalysisRequest(BaseModel):
    update_cv_text: bool = True
    structured_cv: str = ""
    update_profile_text: bool = False
    candidate_summary: str = ""
    apply_skills: bool = True
    skills_to_apply: list[dict] = Field(default_factory=list)
    rescore_jobs: bool = False
    update_resume_cabinet: bool = False
    resume_profile: dict | None = None
    backup_label: str = ""


class CreateResumeBackupRequest(BaseModel):
    label: str = "Manual snapshot"
    resume_profile: dict | None = None


class AddBlacklistRequest(BaseModel):
    domain_or_url: str | None = None
    company: str | None = None
    job_id: str | None = None
    reason: str = "Невозможно заполнить форму (в чёрном списке)"
    hide_job: bool = True
    use_last_opened: bool = False


class MacroStepConfig(BaseModel):
    site: Literal["hirify", "freehire", "linkedin", "upwork"]
    enabled: bool = True
    locations: list[str] = Field(default_factory=list)
    countries: list[str] = Field(default_factory=list)
    hirify_mode: Literal["feeds", "custom"] = "feeds"
    hirify_feed_id: int | str | None = None
    freehire_facets: dict | None = None
    easy_apply: bool = False


class MacroSettingsRequest(BaseModel):
    execution_mode: Literal["per_provider", "batch_all_then_llm"] = "per_provider"
    hours_mode: Literal["auto_from_last_run", "fixed"] = "auto_from_last_run"
    default_hours_old: int = 8
    max_auto_hours_old: int = 72
    results_wanted: int = 50
    llm_limit: int = 50
    steps: list[MacroStepConfig] = Field(default_factory=list)


class RunMacroRequest(BaseModel):
    search_terms: list[str] = Field(default_factory=lambda: list(config.DEFAULT_SEARCH_TERMS))
    llm_model: str = config.DEFAULT_MODEL
    macro_settings: dict | None = None


class SearchUiSettingsRequest(BaseModel):
    provider: str | None = None
    search_terms: str | None = None
    locations_by_provider: dict[str, str] | None = None
    llm_limit: int | None = None
    easy_apply: bool | None = None
    hirify_mode: Literal["feeds", "custom"] | None = None
    hirify_feed_id: int | str | None = None
    freehire_facets: dict | None = None


class AutoApplyRequest(BaseModel):
    auto_submit: bool = False
    max_passes: int = Field(default=2, ge=1, le=3)
    provider: Literal["agy", "gemini", "local"] = "agy"
    agy_model: str | None = None



