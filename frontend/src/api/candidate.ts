import { request } from './http'
import type {
  AtsPreflightCheckResponse,
  CandidateProfileResponse,
  CvPdfAnalysisResponse,
  GeoPreferences,
  PdfExportOptions,
  ResumeProfile,
  ResumeProfileBackupItem,
  ResumeSkillsDiffResponse,
  StoredApplyPdfInfo,
} from './types'

export const candidateApi = {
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
