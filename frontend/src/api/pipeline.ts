import { request } from './http'
import type {
  FreeHireFacetsConfig,
  FreeHireFacetsResponse,
  HirifyFeedsResponse,
  LlmStatusResponse,
  MacroSettings,
  PipelineStatusResponse,
  RunPipelinePayload,
  SearchUiSettings,
} from './types'

export const pipelineApi = {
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
}
