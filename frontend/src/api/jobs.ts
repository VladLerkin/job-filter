import { request } from './http'
import type {
  AnalyticsResponse,
  ApproveDiscoveredApplicationsResponse,
  AutoApplyResultResponse,
  AutoApplyStatusResponse,
  CreateManualApplicationPayload,
  DiscoveredApplicationItem,
  GmailImapStatusResponse,
  JobTab,
  JobsListResponse,
  TrackerPromptResponse,
  TrackerSyncResponse,
  UpdateApplicationStagePayload,
  UserStatus,
} from './types'

export const jobsApi = {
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

  getAnalytics: (days = 0) =>
    request<AnalyticsResponse>(`/api/jobs/analytics?days=${days}`),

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
}
