import { request } from './http'
import type { CandidateSkill, SkillCategory, SkillsMatrixResponse } from './types'

export const skillsApi = {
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
}
