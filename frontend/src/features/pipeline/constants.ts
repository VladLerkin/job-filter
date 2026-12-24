import type { FreeHireFacetsConfig } from '@/api/types'
import type { TranslationKey } from '@/i18n'

export const PROVIDERS: readonly { id: string; name: string; descKey: TranslationKey }[] = [
  { id: 'linkedin', name: 'LinkedIn', descKey: 'search.provider.linkedin.desc' },
  { id: 'hirify', name: 'Hirify', descKey: 'search.provider.hirify.desc' },
  { id: 'freehire', name: 'FreeHire', descKey: 'search.provider.freehire.desc' },
  { id: 'upwork', name: 'Upwork', descKey: 'search.provider.upwork.desc' },
]

export const PROVIDER_LOCATIONS: Record<string, readonly string[]> = {
  linkedin: [
    'EMEA',
    'Worldwide',
    'European Union',
    'United Kingdom',
    'Germany',
    'Netherlands',
    'Poland',
    'Spain',
    'Ireland',
    'Switzerland',
    'United Arab Emirates',
    'United States',
  ],
  hirify: ['Worldwide', 'Georgia', 'Europe', 'United Kingdom', 'Germany', 'Poland'],
  upwork: ['Worldwide', 'EMEA', 'Europe', 'United States', 'United Kingdom'],
  freehire: ['Worldwide'],
}

export const DEFAULT_LOCATION_BY_PROVIDER: Record<string, string> = {
  linkedin: 'EMEA',
  hirify: 'Worldwide',
  upwork: 'Worldwide',
  freehire: 'Worldwide',
}

export const FREEHIRE_FACET_OPTIONS: Record<
  'ai_archetype' | 'category' | 'seniority' | 'work_mode' | 'work_mode_remote_regions',
  readonly { value: string; label: string }[]
> = {
  ai_archetype: [
    { value: 'agent_builder', label: 'Agent Builder' },
    { value: 'rag_app_builder', label: 'RAG App' },
    { value: 'fullstack_ai_engineer', label: 'Fullstack AI' },
    { value: 'cloud_ml_platform_engineer', label: 'Cloud ML Platform' },
    { value: 'ml_trainer_researcher', label: 'ML Researcher' },
    { value: 'devops_infra_engineer', label: 'AI Infra/DevOps' },
  ],
  category: [
    { value: 'ai_engineering', label: 'AI Engineering' },
    { value: 'backend', label: 'Backend' },
    { value: 'software_engineering', label: 'Software Eng' },
    { value: 'ml_ai', label: 'ML / AI' },
    { value: 'architecture', label: 'Architecture' },
    { value: 'fullstack', label: 'Fullstack' },
    { value: 'devops', label: 'DevOps' },
    { value: 'data_engineering', label: 'Data Eng' },
    { value: 'sre', label: 'SRE' },
  ],
  seniority: [
    { value: 'senior', label: 'Senior' },
    { value: 'lead', label: 'Lead' },
    { value: 'staff', label: 'Staff' },
    { value: 'principal', label: 'Principal' },
    { value: 'middle', label: 'Middle' },
  ],
  work_mode: [
    { value: 'remote', label: 'Remote' },
    { value: 'hybrid', label: 'Hybrid' },
  ],
  work_mode_remote_regions: [
    { value: 'eu', label: 'EU' },
    { value: 'global', label: 'Global' },
    { value: 'uk', label: 'UK' },
    { value: 'cis', label: 'CIS' },
    { value: 'north_america', label: 'NA' },
    { value: 'apac', label: 'APAC' },
    { value: 'latam', label: 'LATAM' },
    { value: 'mena', label: 'MENA' },
  ],
}

export const EMPTY_FREEHIRE: FreeHireFacetsConfig = {
  ai_archetype: [],
  category: ['ai_engineering', 'backend', 'software_engineering', 'ml_ai'],
  seniority: ['senior', 'lead', 'staff', 'principal'],
  seniority_exclude: ['intern', 'junior'],
  work_mode: ['remote'],
  work_mode_remote_anywhere: false,
  work_mode_remote_regions: [],
  skills: [],
  skills_mode: 'or',
  reality: ['fresh'],
  posting_language: ['en'],
  is_tech: ['tech'],
  equity_exclude: ['equity_only'],
  via_recruiter: false,
  requires_clearance: false,
  exclude_blacklisted_ats: true,
  q: '',
}

export function normalizeFreeHireFacets(raw?: FreeHireFacetsConfig | null): FreeHireFacetsConfig {
  if (!raw) return { ...EMPTY_FREEHIRE }
  const merged: FreeHireFacetsConfig = { ...EMPTY_FREEHIRE, ...raw }
  if (raw.work_mode_remote_anywhere === undefined && typeof raw.remote_anywhere === 'boolean') {
    merged.work_mode_remote_anywhere = raw.remote_anywhere
  }
  if (
    (!raw.work_mode_remote_regions || raw.work_mode_remote_regions.length === 0) &&
    Array.isArray(raw.regions) &&
    raw.regions.length > 0
  ) {
    merged.work_mode_remote_regions = raw.regions
  }
  if (raw.via_recruiter === undefined && typeof raw.exclude_recruiters === 'boolean') {
    merged.via_recruiter = raw.exclude_recruiters ? false : null
  }
  if (raw.requires_clearance === undefined && typeof raw.exclude_clearance === 'boolean') {
    merged.requires_clearance = raw.exclude_clearance ? false : null
  }
  return merged
}
