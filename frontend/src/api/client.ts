import type {
  AnalyticsResponse,
  ApproveDiscoveredApplicationsResponse,
  AtsPreflightCheckResponse,
  AutoApplyResultResponse,
  AutoApplyStatusResponse,
  BlacklistResponse,
  CandidateProfileResponse,
  CandidateSkill,
  CreateManualApplicationPayload,
  CvPdfAnalysisResponse,
  DiscoveredApplicationItem,
  FreeHireFacetsConfig,
  FreeHireFacetsResponse,
  GeoPreferences,
  GmailImapStatusResponse,
  HirifyFeedsResponse,
  JobTab,
  JobsListResponse,
  LlmStatusResponse,
  MacroSettings,
  PdfExportOptions,
  PipelineStatusResponse,
  ResumeProfile,
  ResumeProfileBackupItem,
  ResumeSkillsDiffResponse,
  RunPipelinePayload,
  SearchUiSettings,
  SkillCategory,
  SkillsMatrixResponse,
  StoredApplyPdfInfo,
  TrackerPromptResponse,
  TrackerSyncResponse,
  UpdateApplicationStagePayload,
  UserStatus,
} from './types'

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText)
    throw new Error(text || `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  listJobs: (tab: JobTab) =>
    request<JobsListResponse>(`/api/jobs?tab=${encodeURIComponent(tab)}`),

  getJobDescription: (jobId: string) =>
    request<{ job_id: string; description: string }>(
      `/api/jobs/${encodeURIComponent(jobId)}/description`
    ),

  updateJobStatus: (
    jobId: string,
    userStatus: UserStatus,
    userRejectReason?: string | null
  ) =>
    request<{ job_id: string; user_status: UserStatus }>(
      `/api/jobs/${encodeURIComponent(jobId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          user_status: userStatus,
          user_reject_reason: userRejectReason ?? null,
        }),
      }
    ),

  recordJobOpened: (jobId: string) =>
    request(`/api/jobs/${encodeURIComponent(jobId)}/opened`, {
      method: 'POST',
    }),

  rescoreAll: () =>
    request<{ rescored: number }>('/api/jobs/rescore', { method: 'POST' }),

  addBlacklist: (payload: {
    domain_or_url?: string | null
    company?: string | null
    job_id?: string | null
    reason?: string
    hide_job?: boolean
  }) =>
    request('/api/blacklist', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLlmStatus: () => request<LlmStatusResponse>('/api/pipeline/llm-status'),

  getPipelineStatus: (since = 0, lang: 'ru' | 'en' = 'ru') =>
    request<PipelineStatusResponse>(`/api/pipeline/status?since=${since}&lang=${lang}`),

  getSearchSettings: () =>
    request<{ search_settings: SearchUiSettings }>('/api/pipeline/search-settings'),

  saveSearchSettings: (settings: SearchUiSettings) =>
    request('/api/pipeline/search-settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  startPipeline: (payload: RunPipelinePayload) =>
    request<{ status: string }>('/api/pipeline/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startMacroPipeline: (macroSettings?: MacroSettings) =>
    request<{ status: string }>('/api/pipeline/start-macro', {
      method: 'POST',
      body: JSON.stringify(macroSettings ? { macro_settings: macroSettings } : {}),
    }),

  getMacroSettings: () =>
    request<{ macro_settings: MacroSettings }>('/api/pipeline/macro-settings'),

  saveMacroSettings: (settings: MacroSettings) =>
    request<{ status: string; macro_settings: MacroSettings }>(
      '/api/pipeline/macro-settings',
      {
        method: 'PUT',
        body: JSON.stringify(settings),
      }
    ),

  stopPipeline: () =>
    request<{ status: string }>('/api/pipeline/stop', { method: 'POST' }),

  updateApplicationStage: (
    jobId: string,
    payload: UpdateApplicationStagePayload
  ) =>
    request(`/api/jobs/${encodeURIComponent(jobId)}/application-stage`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createManualApplication: (payload: CreateManualApplicationPayload) =>
    request('/api/jobs/manual-application', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getTrackerPrompt: () =>
    request<TrackerPromptResponse>('/api/jobs/applied-tracker/prompt'),

  syncAppliedTracker: (reportText: string) =>
    request<TrackerSyncResponse>('/api/jobs/applied-tracker/sync', {
      method: 'POST',
      body: JSON.stringify({
        report_text: reportText,
        apply_updates: true,
      }),
    }),

  getGmailImapStatus: () =>
    request<GmailImapStatusResponse>('/api/jobs/applied-tracker/gmail-status'),

  syncAppliedTrackerGmail: (days = 30) =>
    request<TrackerSyncResponse>('/api/jobs/applied-tracker/sync-gmail', {
      method: 'POST',
      body: JSON.stringify({
        days,
        apply_updates: true,
      }),
    }),

  approveDiscoveredApplications: (items: DiscoveredApplicationItem[]) =>
    request<ApproveDiscoveredApplicationsResponse>(
      '/api/jobs/applied-tracker/approve-discovered',
      {
        method: 'POST',
        body: JSON.stringify({ items }),
      }
    ),

  getHirifyFeeds: () => request<HirifyFeedsResponse>('/api/hirify/feeds'),

  getFreeHireDefaults: () =>
    request<{ defaults: FreeHireFacetsConfig }>('/api/freehire/defaults'),

  queryFreeHireFacets: (facets: FreeHireFacetsConfig, hoursOld?: number) =>
    request<FreeHireFacetsResponse>('/api/freehire/facets', {
      method: 'POST',
      body: JSON.stringify({ facets, hours_old: hoursOld }),
    }),

  getFreeHireProfileSkills: () =>
    request<{
      ok: boolean
      skills: Array<string | { slug: string; count?: number }>
      error?: string
    }>('/api/freehire/profile-skills'),

  getAnalytics: (days = 0) =>
    request<AnalyticsResponse>(`/api/jobs/analytics?days=${days}`),

  getCandidateProfile: () =>
    request<CandidateProfileResponse>('/api/candidate'),

  saveCandidateProfile: (payload: {
    profile_text: string
    cv_text: string
    geo_preferences?: GeoPreferences
  }) =>
    request<CandidateProfileResponse>('/api/candidate', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  saveResumeProfile: (payload: {
    resume_profile: ResumeProfile
    sync_cv_text?: boolean
    sync_profile_text?: boolean
  }) =>
    request<CandidateProfileResponse>('/api/candidate/resume-profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getResumeSkillsDiff: (resumeProfile?: ResumeProfile) =>
    request<ResumeSkillsDiffResponse>('/api/candidate/resume-profile/skills-diff', {
      method: 'POST',
      body: JSON.stringify(resumeProfile ? { resume_profile: resumeProfile } : {}),
    }),

  checkResumeAts: (resumeProfile?: ResumeProfile, exportOptions?: PdfExportOptions) =>
    request<AtsPreflightCheckResponse>('/api/candidate/resume-profile/ats-check', {
      method: 'POST',
      body: JSON.stringify({
        ...(resumeProfile ? { resume_profile: resumeProfile } : {}),
        ...(exportOptions ? { export_options: exportOptions } : {}),
      }),
    }),

  exportResumePdf: async (
    resumeProfile?: ResumeProfile,
    exportOptions?: PdfExportOptions
  ): Promise<{ blob: Blob; filename: string }> => {
    const res = await fetch('/api/candidate/resume-profile/export-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(resumeProfile ? { resume_profile: resumeProfile } : {}),
        ...(exportOptions ? { export_options: exportOptions } : {}),
      }),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText)
      throw new Error(text || `HTTP ${res.status}`)
    }
    const cd = res.headers.get('Content-Disposition') || ''
    const m = cd.match(/filename="?([^"]+)"?/)
    const filename = m ? m[1] : 'CV.pdf'
    const blob = await res.blob()
    return { blob, filename }
  },

  previewResumeAtsText: (resumeProfile?: ResumeProfile, exportOptions?: PdfExportOptions) =>
    request<{ raw_text: string; pdf_size_bytes: number }>(
      '/api/candidate/resume-profile/preview-ats-text',
      {
        method: 'POST',
        body: JSON.stringify({
          ...(resumeProfile ? { resume_profile: resumeProfile } : {}),
          ...(exportOptions ? { export_options: exportOptions } : {}),
        }),
      }
    ),

  listResumeBackups: () =>
    request<{ backups: ResumeProfileBackupItem[] }>('/api/candidate/resume-profile/backups'),

  createResumeBackup: (label: string, resumeProfile?: ResumeProfile) =>
    request<ResumeProfileBackupItem>('/api/candidate/resume-profile/backups', {
      method: 'POST',
      body: JSON.stringify({
        label,
        ...(resumeProfile ? { resume_profile: resumeProfile } : {}),
      }),
    }),

  restoreResumeBackup: (backupId: number) =>
    request<CandidateProfileResponse & { restored_backup_id: number }>(
      `/api/candidate/resume-profile/backups/${backupId}/restore`,
      { method: 'POST' }
    ),

  uploadCvPdf: async (file: File): Promise<CvPdfAnalysisResponse> => {
    const fd = new FormData()
    fd.append('file', file)
    const res = await fetch('/api/candidate/upload-cv-pdf', {
      method: 'POST',
      body: fd,
    })
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText)
      throw new Error(text || `HTTP ${res.status}`)
    }
    return res.json() as Promise<CvPdfAnalysisResponse>
  },

  applyCvAnalysis: (payload: {
    update_cv_text: boolean
    structured_cv: string
    update_profile_text: boolean
    candidate_summary: string
    apply_skills: boolean
    skills_to_apply: unknown[]
    rescore_jobs: boolean
    update_resume_cabinet?: boolean
    resume_profile?: ResumeProfile | null
    backup_label?: string
  }) =>
    request<{
      status: string
      cv_updated: boolean
      cabinet_updated?: boolean
      backup_created_id?: number | null
      skills_applied: number
      rescored: number
    }>('/api/candidate/apply-cv-analysis', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSkillsMatrix: () => request<SkillsMatrixResponse>('/api/skills/matrix'),

  saveSkillCategory: (cat: SkillCategory) =>
    request('/api/skills/category', {
      method: 'POST',
      body: JSON.stringify(cat),
    }),

  deleteSkillCategory: (categoryId: string) =>
    request(`/api/skills/category/${encodeURIComponent(categoryId)}`, {
      method: 'DELETE',
    }),

  saveSkillItem: (skill: CandidateSkill) =>
    request('/api/skills/item', {
      method: 'POST',
      body: JSON.stringify(skill),
    }),

  deleteSkillItem: (skillId: string) =>
    request(`/api/skills/item/${encodeURIComponent(skillId)}`, {
      method: 'DELETE',
    }),

  recalculateSkillPoints: () =>
    request<{ status: string; updated_count: number }>(
      '/api/skills/recalculate-points',
      { method: 'POST' }
    ),

  saveRecencyConfig: (config: {
    enabled: boolean
    tiers: { max_years_ago: number; multiplier: number }[]
    older_multiplier: number
  }) =>
    request<{
      status: string
      recency_config: {
        enabled: boolean
        tiers: { max_years_ago: number; multiplier: number }[]
        older_multiplier: number
      }
      updated_count: number
    }>('/api/skills/recency-config', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  resetSkillsDefaults: () =>
    request('/api/skills/reset-defaults', { method: 'POST' }),

  getBlacklist: () => request<BlacklistResponse>('/api/blacklist'),

  deleteBlacklistDomain: (domain: string) =>
    request<BlacklistResponse>(
      `/api/blacklist/domain/${encodeURIComponent(domain)}`,
      { method: 'DELETE' }
    ),

  deleteBlacklistCompany: (companyKey: string) =>
    request<BlacklistResponse>(
      `/api/blacklist/company/${encodeURIComponent(companyKey)}`,
      { method: 'DELETE' }
    ),

  getAutoApplyStatus: () =>
    request<AutoApplyStatusResponse>('/api/jobs/auto-apply/status'),

  stopAutoApply: () =>
    request<{ success: boolean; message?: string }>('/api/jobs/auto-apply/stop', {
      method: 'POST',
    }),

  autoApplyJob: (
    jobId: string,
    payload: { auto_submit?: boolean; max_passes?: number; provider?: 'agy' | 'gemini' | 'local' } = {}
  ) =>
    request<AutoApplyResultResponse>(`/api/jobs/${encodeURIComponent(jobId)}/auto-apply`, {
      method: 'POST',
      body: JSON.stringify({
        auto_submit: Boolean(payload.auto_submit),
        max_passes: payload.max_passes ?? 2,
        provider: payload.provider ?? 'agy',
      }),
    }),

  getApplyPdfInfo: () =>
    request<StoredApplyPdfInfo>('/api/candidate/apply-pdf'),

  uploadApplyPdf: async (file: File): Promise<StoredApplyPdfInfo> => {
    const form = new FormData()
    form.append('file', file)
    const res = await fetch('/api/candidate/apply-pdf', {
      method: 'POST',
      body: form,
    })
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText)
      throw new Error(text || `HTTP ${res.status}`)
    }
    return res.json() as Promise<StoredApplyPdfInfo>
  },

  deleteApplyPdf: () =>
    request<StoredApplyPdfInfo>('/api/candidate/apply-pdf', { method: 'DELETE' }),
}
