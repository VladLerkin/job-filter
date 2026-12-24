import type { Dispatch, SetStateAction } from 'react'
import { RotateCcw, Sparkles } from 'lucide-react'
import type { FreeHireFacetsConfig } from '@/api/types'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'
import { FREEHIRE_FACET_OPTIONS } from './constants'

type FacetChipKey =
  | 'ai_archetype'
  | 'category'
  | 'seniority'
  | 'work_mode'
  | 'work_mode_remote_regions'

interface FreehireFacetsFormProps {
  fhFacets: FreeHireFacetsConfig
  setFhFacets: Dispatch<SetStateAction<FreeHireFacetsConfig>>
  fhSkillsText: string
  setFhSkillsText: (val: string) => void
  fhAvailable: Record<string, Record<string, number>>
  fhLiveTotal: number | null
  fhLoading: boolean
  onToggleFacetValue: (key: FacetChipKey, value: string) => void
  onToggleSuggestedSkill: (slug: string) => void
  onFillProfileSkills: () => void
  onResetFreeHire: () => void
}

export function FreehireFacetsForm({
  fhFacets,
  setFhFacets,
  fhSkillsText,
  setFhSkillsText,
  fhAvailable,
  fhLiveTotal,
  fhLoading,
  onToggleFacetValue,
  onToggleSuggestedSkill,
  onFillProfileSkills,
  onResetFreeHire,
}: FreehireFacetsFormProps) {
  const { t } = useI18n()

  const renderFacetChips = (key: FacetChipKey, label: string) => {
    const liveKey = key === 'work_mode_remote_regions' ? 'regions' : key
    const counts = fhAvailable[liveKey] || {}
    const selected = fhFacets[key] || []
    const presets = FREEHIRE_FACET_OPTIONS[key] || []
    const presetValues = new Set(presets.map((p) => p.value))

    const extraEntries = Object.entries(counts)
      .filter(([val]) => !presetValues.has(val))
      .slice(0, Math.max(0, 14 - presets.length))
      .map(([val]) => ({ value: val, label: val }))

    const allOptions = [...presets, ...extraEntries]
    return (
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-zinc-400">{label}</div>
        <div className="flex flex-wrap gap-1.5">
          {allOptions.map((opt) => {
            const active = selected.includes(opt.value)
            const cnt = counts[opt.value]
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onToggleFacetValue(key, opt.value)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] border transition cursor-pointer',
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/60'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:border-zinc-700'
                )}
              >
                {opt.label}
                {typeof cnt === 'number' && (
                  <span className="ml-1 opacity-60 font-mono text-[10px]">{cnt}</span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="p-5 rounded-xl bg-zinc-900/40 border border-cyan-500/30 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold text-cyan-300">FreeHire Facets</span>
          <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-cyan-950/70 text-cyan-200 border border-cyan-700/50">
            {fhLoading
              ? t('search.freehire.counting')
              : t('search.freehire.jobsCount', { count: fhLiveTotal ?? '—' })}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onFillProfileSkills}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-xs text-indigo-300 border border-zinc-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> {t('search.freehire.profileSkills')}
          </button>
          <button
            type="button"
            onClick={onResetFreeHire}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-xs text-zinc-400 hover:text-zinc-200 border border-zinc-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {t('common.reset')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {renderFacetChips('ai_archetype', 'AI Archetype')}
        {renderFacetChips('category', 'Category')}
        {renderFacetChips('seniority', 'Seniority')}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-zinc-400">
              Work Mode & Remote Geo
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(fhFacets.work_mode_remote_anywhere)}
                onChange={(e) =>
                  setFhFacets((prev) => ({
                    ...prev,
                    work_mode_remote_anywhere: e.target.checked,
                  }))
                }
              />
              <span>Remote Anywhere (Worldwide)</span>
            </label>
          </div>
          {renderFacetChips('work_mode', 'Work Mode')}
        </div>
        <div className="md:col-span-2">
          {renderFacetChips('work_mode_remote_regions', 'Remote Regions')}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-zinc-800/70">
        <div className="md:col-span-8 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>{t('search.freehire.skillsLabel')}</span>
            <select
              value={fhFacets.skills_mode || 'or'}
              onChange={(e) =>
                setFhFacets((prev) => ({
                  ...prev,
                  skills_mode: e.target.value as 'or' | 'and',
                }))
              }
              className="bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5 text-[11px] text-zinc-200"
            >
              <option value="or">{t('search.freehire.logicOr')}</option>
              <option value="and">{t('search.freehire.logicAnd')}</option>
            </select>
          </div>
          <input
            value={fhSkillsText}
            onChange={(e) => {
              setFhSkillsText(e.target.value)
              const skills = e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
              setFhFacets((prev) => ({ ...prev, skills }))
            }}
            placeholder="python, llm, rag, agentic-ai, kotlin..."
            className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-cyan-500"
          />
          {Object.keys(fhAvailable.skills || {}).length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1 max-h-16 overflow-y-auto">
              {Object.entries(fhAvailable.skills || {})
                .slice(0, 18)
                .map(([slug, cnt]) => {
                  const active = (fhFacets.skills || []).includes(slug)
                  return (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => onToggleSuggestedSkill(slug)}
                      className={cn(
                        'px-2 py-0.5 rounded-md text-[10px] font-mono border transition cursor-pointer',
                        active
                          ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/60'
                          : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:border-zinc-700'
                      )}
                    >
                      {slug} <span className="opacity-60">{cnt}</span>
                    </button>
                  )
                })}
            </div>
          )}
        </div>
        <div className="md:col-span-4 space-y-1">
          <label className="text-xs text-zinc-400">{t('search.freehire.queryLabel')}</label>
          <input
            value={fhFacets.q || ''}
            onChange={(e) => setFhFacets((prev) => ({ ...prev, q: e.target.value }))}
            placeholder={t('search.freehire.queryPlaceholder')}
            className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-zinc-300 pt-2 border-t border-zinc-800/70">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={(fhFacets.reality || []).includes('fresh')}
            onChange={(e) =>
              setFhFacets((prev) => ({
                ...prev,
                reality: e.target.checked ? ['fresh'] : [],
              }))
            }
          />
          {t('search.freehire.onlyFresh')}
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={(fhFacets.posting_language || []).includes('en')}
            onChange={(e) =>
              setFhFacets((prev) => ({
                ...prev,
                posting_language: e.target.checked ? ['en'] : [],
              }))
            }
          />
          {t('search.freehire.onlyEn')}
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={fhFacets.via_recruiter === false}
            onChange={(e) =>
              setFhFacets((prev) => ({
                ...prev,
                via_recruiter: e.target.checked ? false : null,
              }))
            }
          />
          {t('search.freehire.noRecruiters')}
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={fhFacets.requires_clearance === false}
            onChange={(e) =>
              setFhFacets((prev) => ({
                ...prev,
                requires_clearance: e.target.checked ? false : null,
              }))
            }
          />
          {t('search.freehire.noClearance')}
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(fhFacets.exclude_blacklisted_ats)}
            onChange={(e) =>
              setFhFacets((prev) => ({
                ...prev,
                exclude_blacklisted_ats: e.target.checked,
              }))
            }
          />
          {t('search.freehire.excludeBlacklisted')}
        </label>
      </div>
    </div>
  )
}
