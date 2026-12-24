import { request } from './http'
import type { BlacklistResponse } from './types'

export const blacklistApi = {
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
}
