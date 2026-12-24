export type JobTab = 'top' | 'good' | 'fair' | 'pending' | 'applied' | 'rejected'

export type UserStatus = 'new' | 'applied' | 'saved' | 'hidden' | 'rejected'

export interface JobEnrichment {
  resume_fit?: {
    summary?: string
    summary_en?: string
    matched_required?: string[]
    missing_required?: string[]
    match_score?: number
  }
  responsibilities?: string[]
  requirements?: string[]
  nice_to_have?: string[]
  location_restrictions?: string[]
  remote_policy_detail?: string
  salary_estimate?: string
  contract_type?: string
  tech_stack?: string[]
  red_flags?: string[]
  summary?: string
}

export interface JobScoreDetails {
  matched_skills?: string[]
  missing_skills?: string[]
  breakdown?: string[]
  tier?: string
}

export interface InterviewPlanStep {
  stage: string
  title: string
  status: 'planned' | 'scheduled' | 'awaiting_feedback' | 'passed' | 'failed' | 'skipped'
  date?: string | null
  follow_up_date?: string | null
  contact?: string | null
  notes?: string | null
}

export interface JobItem {
  job_id: string
  title: string
  company?: string | null
  site?: string | null
  url: string
  apply_url?: string | null
  ats_domain?: string | null
  location?: string | null
  is_remote?: number | boolean | null
  date_posted?: string | null
  salary?: string | null
  seniority_level?: string | null
  industry?: string | null
  score: number | null
  tier?: string | null
  user_status: UserStatus
  reject_reason?: string | null
  rejection_source?: 'auto' | 'user' | null
  rejection_category?: string | null
  rejection_reason_display?: string | null
  is_bad_board?: boolean
  bad_board_reason?: string | null
  has_description?: boolean
  enrichment?: JobEnrichment | null
  score_details?: JobScoreDetails | null
  application_stage?: string | null
  applied_at?: string | null
  expected_salary?: string | null
  personal_notes?: string | null
  recruiter_contact?: string | null
  follow_up_date?: string | null
  follow_up_contact?: string | null
  company_reject_reason?: string | null
  application_email_url?: string | null
  rejected_after_stage?: string | null
  work_type?: string | null
  interview_plan?: InterviewPlanStep[]
  application_stage_history?: Array<{
    stage: string
    at?: string
    note?: string
  }>
}

export type ApplicationStage =
  | 'applied'
  | 'confirmed'
  | 'ai_interview'
  | 'hr_interview'
  | 'interview'
  | 'test_task'
  | 'tech_interview'
  | 'final_interview'
  | 'offer'
  | 'no_response'
  | 'rejected_by_company'

export interface UpdateApplicationStagePayload {
  application_stage: ApplicationStage
  company_reject_reason?: string | null
  application_email_url?: string | null
  applied_at?: string | null
  expected_salary?: string | null
  personal_notes?: string | null
  recruiter_contact?: string | null
  apply_url?: string | null
  work_type?: 'remote' | 'hybrid' | 'onsite' | '' | null
  follow_up_date?: string | null
  follow_up_contact?: string | null
  rejected_after_stage?: string | null
  interview_plan?: InterviewPlanStep[]
}

export interface CreateManualApplicationPayload {
  title: string
  company?: string
  applied_at?: string | null
  application_stage?: ApplicationStage
  url?: string | null
  apply_url?: string | null
  site?: string
  work_type?: 'remote' | 'hybrid' | 'onsite' | '' | null
  expected_salary?: string | null
  company_reject_reason?: string | null
  personal_notes?: string | null
  recruiter_contact?: string | null
  application_email_url?: string | null
  follow_up_date?: string | null
  follow_up_contact?: string | null
}

export interface TrackerPromptResponse {
  prompt: string
  applied_count?: number
  companies?: string[]
}

export interface TrackerSyncUpdateItem {
  job_id?: string
  company?: string
  title?: string
  old_stage?: string
  new_stage?: string
  reason?: string
}

export interface DiscoveredApplicationItem {
  company: string
  title: string
  stage: ApplicationStage
  reason?: string | null
  email_url?: string | null
  thread_id?: string | null
  email_subject?: string | null
  applied_at?: string | null
  existing_job_id?: string | null
  existing_user_status?: string | null
}

export interface ApproveDiscoveredApplicationsResponse {
  created_count: number
  promoted_count: number
  updated_count: number
  skipped_count: number
  jobs: Array<{
    job_id: string
    company?: string
    title?: string
    stage: string
    action: 'created' | 'promoted' | 'updated'
  }>
}

export interface TrackerSyncResponse {
  summary?: string
  updated_count?: number
  confirmed_count?: number
  rejected_count?: number
  interview_count?: number
  emails_scanned?: number
  emails_matched_filter?: number
  source?: string
  days?: number
  updates?: (TrackerSyncUpdateItem & { stage?: string })[]
  discovered_applications?: DiscoveredApplicationItem[]
  discovered_count?: number
}

export interface GmailImapStatusResponse {
  configured: boolean
  email_masked: string | null
  default_days: number
}

export interface HirifyFeedItem {
  id: number | string
  name?: string
  title?: string
  is_active?: boolean
}

export interface HirifyFeedsResponse {
  configured: boolean
  message?: string
  error?: string
  feeds: HirifyFeedItem[]
}

export interface FreeHireFacetsConfig {
  ai_archetype?: string[]
  category?: string[]
  seniority?: string[]
  seniority_exclude?: string[]
  work_mode?: string[]
  work_mode_remote_anywhere?: boolean
  work_mode_remote_regions?: string[]
  regions?: string[]
  remote_anywhere?: boolean
  skills?: string[]
  skills_mode?: 'or' | 'and'
  reality?: string[]
  posting_language?: string[]
  is_tech?: string[]
  equity_exclude?: string[]
  via_recruiter?: boolean | null
  requires_clearance?: boolean | null
  exclude_recruiters?: boolean
  exclude_clearance?: boolean
  exclude_blacklisted_ats?: boolean
  q?: string
}

export interface FreeHireFacetsResponse {
  ok: boolean
  error?: string
  total: number
  facets: Record<string, Record<string, number>>
  excluded_ats_sources?: string[]
}

export interface AnalyticsResponse {
  days: number
  cutoff_date?: string | null
  summary: {
    total_processed: number
    matched_actionable: number
    applied_total: number
    applied_waiting: number
    applied_confirmed: number
    applied_interview: number
    applied_offer: number
    applied_no_response: number
    applied_rejected: number
    applied_with_response: number
    rejected_auto: number
    rejected_user: number
  }
  rates: {
    match_rate: number
    apply_rate: number
    response_rate: number
    confirmed_rate: number
    interview_rate: number
    offer_rate: number
    rejection_rate: number
  }
  application_stages: Record<string, number>
  funnel: Array<{
    key: string
    count: number
    pct_of_processed?: number
    pct_of_applied?: number
  }>
  timeline: Array<{
    date: string
    processed: number
    matched: number
    applied: number
    confirmed: number
    interview: number
    rejected_by_company: number
    offer: number
  }>
  by_source: Array<{
    site: string
    processed: number
    matched: number
    applied: number
    confirmed: number
    interview: number
    offer: number
    rejected_by_company: number
    response_rate: number
  }>
  auto_reject_reasons: Array<{ category: string; count: number; pct: number }>
  user_reject_reasons: Array<{ category: string; count: number; pct: number }>
  company_reject_reasons: Array<{
    category: string
    count: number
    pct: number
    examples?: Array<{ company?: string; title?: string; reason?: string }>
  }>
  company_reject_summary?: {
    total: number
    specific_count: number
    specific_pct: number
    generic_count: number
    generic_pct: number
  }
  rejected_after_stages?: Array<{ stage: string; count: number; pct: number }>
  skills_analytics?: {
    enriched_jobs: number
    llm: {
      jobs_count: number
      missing: Array<{ skill: string; count: number; pct: number }>
      matched: Array<{ skill: string; count: number; pct: number }>
    }
    scorer: {
      jobs_count: number
      missing: Array<{ skill: string; count: number; pct: number }>
      matched: Array<{ skill: string; count: number; pct: number }>
    }
  }
}

export interface GeoPreferences {
  current_location?: string
  allowed_macro_regions?: string[]
  citizenships?: string[]
  relocation_policy?: 'with_sponsorship_only' | 'no_relocation' | 'open_to_relocation'
  allow_worldwide_remote?: boolean
  allow_ru_remote?: boolean
  reject_single_foreign_country?: boolean
  reject_business_travel?: boolean
  custom_notes?: string
}

export interface PersonalInfo {
  full_name: string
  position: string
  location: string
  relocation_note: string
  email: string
  phone: string
  telegram: string
  linkedin: string
  github: string
  portfolio: string
}

export interface SummaryInfo {
  headline: string
  text: string
}

export interface ExperienceItem {
  id: string
  role: string
  company: string
  company_description: string
  company_url: string
  employment_type: string
  location: string
  start_date: string
  end_date: string
  is_current: boolean
  intro: string
  bullets: string[]
  tech_stack: string[]
}

export interface ProjectItem {
  id: string
  name: string
  url: string
  description: string
  tech_stack: string[]
}

export interface EducationItem {
  id: string
  degree: string
  institution: string
  location: string
  start_year: string
  end_year: string
}

export interface CertificationItem {
  id: string
  name: string
  date_range: string
  url: string
}

export interface LanguageItem {
  id: string
  language: string
  level: string
}

export interface PdfExportOptions {
  include_summary: boolean
  include_experience_tech_stack: boolean
  include_company_description: boolean
  include_skills: boolean
  group_skills_by_category: boolean
  include_projects: boolean
  include_languages: boolean
  include_education: boolean
  include_certifications: boolean
}

export interface ResumeProfile {
  personal: PersonalInfo
  summary: SummaryInfo
  skills: string[]
  experience: ExperienceItem[]
  projects: ProjectItem[]
  education: EducationItem[]
  certifications: CertificationItem[]
  languages: LanguageItem[]
  export_options: PdfExportOptions
}

export interface AtsWarningItem {
  code: string
  severity: 'error' | 'warning' | 'info'
  message: string
  items?: string[]
}

export interface AtsPreflightCheckResponse {
  score: number
  warnings: AtsWarningItem[]
  unbacked_skills: string[]
  total_skills: number
  experience_count: number
}

export interface CandidateProfileResponse {
  profile_text: string
  cv_text: string
  geo_preferences?: GeoPreferences | null
  resume_profile?: ResumeProfile | null
  updated_at?: string | null
  ats_check?: AtsPreflightCheckResponse
}

export interface CvSkillDiffItem {
  skill_id: string
  category_id: string
  category_title?: string
  name: string
  years_experience?: number
  new_years?: number
  weight_points?: number
  new_points?: number
  is_primary: boolean
  aliases: string[]
  status: 'new' | 'updated' | 'unchanged'
  selected?: boolean
  old_years?: number | null
  old_points?: number | null
  old_last_used_year?: number | null
  new_last_used_year?: number | null
  last_used_year?: number | null
  sources?: string[]
}

export interface ResumeProfileBackupItem {
  backup_id: number
  label: string
  created_at: string
  resume_profile?: ResumeProfile | null
}

export interface ResumeSkillsDiffResponse {
  skills_diff: CvSkillDiffItem[]
  available_categories: Array<{ category_id: string; title: string }>
  total_extracted: number
}

export interface CvPdfAnalysisResponse {
  filename: string
  raw_text_length: number
  structured_cv: string
  candidate_summary: string
  total_years_experience?: number | null
  skills_diff: CvSkillDiffItem[]
  available_categories: Array<{ category_id: string; title: string }>
  resume_profile?: ResumeProfile | null
}

export interface SkillCategory {
  category_id: string
  title: string
  multiplier: number
  max_points: number
  sort_order: number
}

export interface CandidateSkill {
  skill_id: string
  category_id: string
  name: string
  years_experience: number
  weight_points: number
  is_primary: boolean
  aliases: string[]
  last_used_year?: number | null
}

export interface RecencyTier {
  max_years_ago: number
  multiplier: number
}

export interface RecencyConfig {
  enabled: boolean
  tiers: RecencyTier[]
  older_multiplier: number
}

export interface SkillsMatrixResponse {
  categories: SkillCategory[]
  skills: CandidateSkill[]
  recency_config?: RecencyConfig
}

export interface BlacklistBoardItem {
  domain: string
  reason?: string
  created_at?: string
}

export interface BlacklistCompanyItem {
  company_key: string
  company_name?: string
  ats_domain?: string
  reason?: string
}

export interface BlacklistResponse {
  boards: BlacklistBoardItem[]
  companies: BlacklistCompanyItem[]
  last_opened_job?: {
    job_id?: string
    title?: string
    company?: string
    url?: string
  } | null
}

export interface JobsStats {
  total_in_db: number
  top_match: number
  good_match: number
  fair_match: number
  actionable: number
  pending_llm: number
  applied: number
  applied_waiting: number
  applied_confirmed: number
  applied_interview: number
  applied_offer: number
  applied_no_response: number
  applied_rejected: number
  rejected: number
  rejected_user: number
  rejected_auto: number
  bad_boards_count: number
  app_version?: string
}

export interface JobsListResponse {
  jobs: JobItem[]
  stats: JobsStats
  tab: string
}

export interface ProviderCheckInfo {
  last_checked_at?: string | null
  hours_since?: number | null
}

export interface LlmStatusResponse {
  installed: boolean
  path?: string | null
  expected_path?: string | null
  model: string
  docs_url: string
  data_dir: string
}

export interface PipelineStatusResponse {
  running: boolean
  started_at?: string | null
  finished_at?: string | null
  logs: string[]
  logs_total?: number
  error?: string | null
  provider_checks?: Record<string, ProviderCheckInfo>
}

export interface SearchUiSettings {
  provider?: string
  search_terms?: string
  locations_by_provider?: Record<string, string>
  llm_limit?: number
  easy_apply?: boolean
  hirify_mode?: 'feeds' | 'custom'
  hirify_feed_id?: string | number | null
  freehire_facets?: FreeHireFacetsConfig | Record<string, unknown> | null
}

export interface RunPipelinePayload {
  search_terms?: string[]
  site_names?: string[]
  location?: string
  results_wanted?: number
  hours_old?: number
  easy_apply?: boolean
  llm_limit?: number
  enrich_only?: boolean
  hirify_mode?: 'feeds' | 'custom'
  hirify_feed_id?: string | number | null
  freehire_facets?: FreeHireFacetsConfig | null
}

export interface MacroStepConfig {
  site: 'hirify' | 'freehire' | 'linkedin' | 'upwork'
  enabled: boolean
  locations: string[]
  countries?: string[]
  hirify_mode?: 'feeds' | 'custom'
  hirify_feed_id?: string | number | null
  freehire_facets?: FreeHireFacetsConfig | null
  easy_apply?: boolean
}

export interface MacroSettings {
  execution_mode: 'per_provider' | 'batch_all_then_llm'
  hours_mode: 'auto_from_last_run' | 'fixed'
  default_hours_old: number
  max_auto_hours_old: number
  results_wanted: number
  llm_limit: number
  steps: MacroStepConfig[]
}

export interface StoredApplyPdfInfo {
  exists: boolean
  filename: string | null
  size_bytes: number
  updated_at: string | null
}

export interface AutoApplyStatusResponse {
  online: boolean
  can_autostart?: boolean
  url: string
  is_filling: boolean
  current_step: number
  total_steps: number
  apply_pdf: StoredApplyPdfInfo
}

export interface AutoApplyResultResponse {
  job_id: string
  status: 'submitted' | 'needs_review' | 'email_draft' | 'closed' | 'location_restricted' | 'cancelled' | 'error'
  marked_applied: boolean
  marked_closed?: boolean
  marked_location_rejected?: boolean
  closed_reason?: string | null
  location_reason?: string | null
  passes: number
  blocker: string | null
  missing_required: string[]
  validation_errors: string[]
  page_url: string
  message: string
  used_pdf: string | null
}
