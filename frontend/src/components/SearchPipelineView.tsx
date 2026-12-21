import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Brain,
  Play,
  RotateCcw,
  Save,
  Settings2,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Zap,
} from 'lucide-react'
import { api } from '@/api/client'
import type {
  FreeHireFacetsConfig,
  HirifyFeedItem,
  MacroSettings,
  MacroStepConfig,
  ProviderCheckInfo,
} from '@/api/types'
import { cn, formatRelativeHours } from '@/lib/utils'
import { useI18n, type TranslationKey } from '@/i18n'

interface SearchPipelineViewProps {
  running: boolean
  logs: string[]
  onClearLogs: () => void
  providerChecks?: Record<string, ProviderCheckInfo>
  onStarted: () => void
  onToast: (msg: string) => void
}

const PROVIDERS: readonly { id: string; name: string; descKey: TranslationKey }[] = [
  { id: 'linkedin', name: 'LinkedIn', descKey: 'search.provider.linkedin.desc' },
  { id: 'hirify', name: 'Hirify', descKey: 'search.provider.hirify.desc' },
  { id: 'freehire', name: 'FreeHire', descKey: 'search.provider.freehire.desc' },
  { id: 'upwork', name: 'Upwork', descKey: 'search.provider.upwork.desc' },
]

const PROVIDER_LOCATIONS: Record<string, readonly string[]> = {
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

const DEFAULT_LOCATION_BY_PROVIDER: Record<string, string> = {
  linkedin: 'EMEA',
  hirify: 'Worldwide',
  upwork: 'Worldwide',
  freehire: 'Worldwide',
}

const FREEHIRE_FACET_OPTIONS: Record<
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

const EMPTY_FREEHIRE: FreeHireFacetsConfig = {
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

function normalizeFreeHireFacets(raw?: FreeHireFacetsConfig | null): FreeHireFacetsConfig {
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

export function SearchPipelineView({
  running,
  logs,
  onClearLogs,
  providerChecks,
  onStarted,
  onToast,
}: SearchPipelineViewProps) {
  const { lang, t } = useI18n()
  const [modeTab, setModeTab] = useState<'manual' | 'macro'>('manual')

  // Manual search state
  const [provider, setProvider] = useState<string>('linkedin')
  const [searchTerms, setSearchTerms] = useState('')
  const [locationsByProvider, setLocationsByProvider] = useState<Record<string, string>>({
    ...DEFAULT_LOCATION_BY_PROVIDER,
  })
  const location = locationsByProvider[provider] || DEFAULT_LOCATION_BY_PROVIDER[provider] || 'Worldwide'
  const setLocation = (val: string) =>
    setLocationsByProvider((prev) => ({ ...prev, [provider]: val }))
  const [hoursOld, setHoursOld] = useState(4)
  const [llmLimit, setLlmLimit] = useState(50)
  const [easyApply, setEasyApply] = useState(false)
  const [busy, setBusy] = useState(false)

  // Hirify state
  const [hirifyMode, setHirifyMode] = useState<'feeds' | 'custom'>('feeds')
  const [hirifyFeedId, setHirifyFeedId] = useState<string>('all_active')
  const [hirifyFeeds, setHirifyFeeds] = useState<HirifyFeedItem[]>([])
  const [hirifyLoading, setHirifyLoading] = useState(false)

  // FreeHire state
  const [fhFacets, setFhFacets] = useState<FreeHireFacetsConfig>(EMPTY_FREEHIRE)
  const [fhSkillsText, setFhSkillsText] = useState('')
  const [fhLiveTotal, setFhLiveTotal] = useState<number | null>(null)
  const [fhAvailable, setFhAvailable] = useState<Record<string, Record<string, number>>>({})
  const [fhLoading, setFhLoading] = useState(false)

  // Macro settings state
  const [macro, setMacro] = useState<MacroSettings | null>(null)
  const [savingMacro, setSavingMacro] = useState(false)

  const logRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight
    }
  }, [logs])

  useEffect(() => {
    api
      .getSearchSettings()
      .then(({ search_settings }) => {
        if (!search_settings) return
        if (search_settings.provider) setProvider(search_settings.provider)
        if (search_settings.search_terms) setSearchTerms(search_settings.search_terms)
        if (search_settings.locations_by_provider) {
          setLocationsByProvider((prev) => ({
            ...prev,
            ...search_settings.locations_by_provider,
          }))
        }
        if (typeof search_settings.llm_limit === 'number') {
          setLlmLimit(search_settings.llm_limit)
        }
        if (typeof search_settings.easy_apply === 'boolean') {
          setEasyApply(search_settings.easy_apply)
        }
        if (search_settings.hirify_mode) setHirifyMode(search_settings.hirify_mode)
        if (search_settings.hirify_feed_id) {
          setHirifyFeedId(String(search_settings.hirify_feed_id))
        }
        if (search_settings.freehire_facets) {
          const saved = normalizeFreeHireFacets(
            search_settings.freehire_facets as FreeHireFacetsConfig
          )
          setFhFacets(saved)
          if (Array.isArray(saved.skills)) {
            setFhSkillsText(saved.skills.join(', '))
          }
        }
      })
      .catch(() => {})

    api
      .getMacroSettings()
      .then((res) => setMacro(res.macro_settings))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (provider !== 'hirify' && modeTab !== 'macro') return
    setHirifyLoading(true)
    api
      .getHirifyFeeds()
      .then((res) => setHirifyFeeds(res.feeds || []))
      .catch(() => setHirifyFeeds([]))
      .finally(() => setHirifyLoading(false))
  }, [provider, modeTab])

  useEffect(() => {
    if (provider !== 'freehire' || modeTab !== 'manual') return
    const timer = setTimeout(() => {
      setFhLoading(true)
      api
        .queryFreeHireFacets(fhFacets, hoursOld)
        .then((res) => {
          if (res.ok) {
            setFhLiveTotal(res.total)
            setFhAvailable(res.facets || {})
          }
        })
        .catch(() => {})
        .finally(() => setFhLoading(false))
    }, 300)
    return () => clearTimeout(timer)
  }, [provider, modeTab, fhFacets, hoursOld])

  const toggleFacetValue = (
    key: 'ai_archetype' | 'category' | 'seniority' | 'work_mode' | 'work_mode_remote_regions',
    val: string
  ) => {
    setFhFacets((prev) => {
      const cur = prev[key] || []
      const next = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val]
      return { ...prev, [key]: next }
    })
  }

  const toggleSuggestedSkill = (slug: string) => {
    setFhFacets((prev) => {
      const cur = prev.skills || []
      const next = cur.includes(slug) ? cur.filter((x) => x !== slug) : [...cur, slug]
      setFhSkillsText(next.join(', '))
      return { ...prev, skills: next }
    })
  }

  const fillProfileSkills = async () => {
    try {
      const res = await api.getFreeHireProfileSkills()
      const slugs = (res.skills || [])
        .map((item) => (typeof item === 'string' ? item : item?.slug || ''))
        .map((s) => s.trim())
        .filter(Boolean)
      if (res.ok && slugs.length > 0) {
        setFhSkillsText(slugs.join(', '))
        setFhFacets((prev) => ({ ...prev, skills: slugs }))
        onToast(t('search.toast.profileSkillsPicked', { count: slugs.length }))
      }
    } catch {
      onToast(t('search.toast.profileSkillsError'))
    }
  }

  const resetFreeHire = async () => {
    try {
      const { defaults } = await api.getFreeHireDefaults()
      const norm = normalizeFreeHireFacets(defaults)
      setFhFacets(norm)
      setFhSkillsText((norm.skills || []).join(', '))
    } catch {
      setFhFacets({ ...EMPTY_FREEHIRE })
      setFhSkillsText('')
    }
  }

  const runSearch = async (enrichOnly: boolean) => {
    setBusy(true)
    try {
      const terms = searchTerms
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const res = await api.startPipeline({
        site_names: [provider],
        search_terms: terms.length ? terms : undefined,
        location,
        hours_old: hoursOld,
        llm_limit: llmLimit,
        easy_apply: easyApply,
        enrich_only: enrichOnly,
        hirify_mode: provider === 'hirify' ? hirifyMode : undefined,
        hirify_feed_id:
          provider === 'hirify' && hirifyMode === 'feeds'
            ? hirifyFeedId === 'all_active'
              ? 'all_active'
              : Number(hirifyFeedId) || hirifyFeedId
            : undefined,
        freehire_facets: provider === 'freehire' ? fhFacets : undefined,
      })
      onToast(
        res.status === 'already_running'
          ? t('search.toast.alreadyRunning')
          : enrichOnly
            ? t('search.toast.startedEnrichOnly')
            : t('search.toast.startedSearch', { provider })
      )
      onStarted()
    } catch (e) {
      onToast(t('search.toast.startError', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setBusy(false)
    }
  }

  const runMacro = async (settingsOverride?: MacroSettings) => {
    setBusy(true)
    try {
      const res = await api.startMacroPipeline(settingsOverride)
      onToast(
        res.status === 'already_running'
          ? t('search.toast.alreadyRunning')
          : t('search.toast.startedMacro')
      )
      onStarted()
    } catch (e) {
      onToast(t('search.toast.macroError', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setBusy(false)
    }
  }

  const saveMacro = async (andRun: boolean) => {
    if (!macro) return
    setSavingMacro(true)
    try {
      const syncedMacro: MacroSettings = {
        ...macro,
        steps: macro.steps.map((s) =>
          s.site === 'freehire' ? { ...s, freehire_facets: fhFacets } : s
        ),
      }
      const res = await api.saveMacroSettings(syncedMacro)
      api.saveSearchSettings({ freehire_facets: fhFacets }).catch(() => {})
      setMacro(res.macro_settings)
      onToast(t('search.toast.macroSaved'))
      setModeTab('manual')
      if (andRun) {
        await runMacro(res.macro_settings)
      }
    } catch (e) {
      onToast(t('common.saveError', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setSavingMacro(false)
    }
  }

  const updateMacroStep = (idx: number, patch: Partial<MacroStepConfig>) => {
    setMacro((prev) => {
      if (!prev) return prev
      const steps = prev.steps.map((s, i) => (i === idx ? { ...s, ...patch } : s))
      return { ...prev, steps }
    })
  }

  const moveMacroStep = (idx: number, dir: -1 | 1) => {
    setMacro((prev) => {
      if (!prev) return prev
      const target = idx + dir
      if (target < 0 || target >= prev.steps.length) return prev
      const steps = [...prev.steps]
      const [item] = steps.splice(idx, 1)
      steps.splice(target, 0, item)
      return { ...prev, steps }
    })
  }

  const toggleMacroStepLocation = (idx: number, loc: string) => {
    if (!macro) return
    const cur = macro.steps[idx]?.locations || []
    const next = cur.includes(loc) ? cur.filter((x) => x !== loc) : [...cur, loc]
    updateMacroStep(idx, { locations: next.length > 0 ? next : [loc] })
  }

  const stop = async () => {
    await api.stopPipeline().catch(() => {})
    onToast(t('search.toast.stopSignal'))
  }

  const enabledMacroCount = macro?.steps.filter((s) => s.enabled).length ?? 0

  const renderFacetChips = (
    key: 'ai_archetype' | 'category' | 'seniority' | 'work_mode' | 'work_mode_remote_regions',
    label: string
  ) => {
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
                onClick={() => toggleFacetValue(key, opt.value)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] border transition cursor-pointer',
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/60'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:border-zinc-700'
                )}
              >
                {opt.label}{' '}
                {cnt !== undefined && (
                  <span className="font-mono text-[10px] opacity-65">{cnt}</span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-zinc-950">
      {/* Top Action Header */}
      <div className="px-6 py-4 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-base font-semibold text-zinc-100 flex items-center gap-2.5">
            {modeTab === 'macro' ? t('search.title.macro') : t('search.title.manual')}
            {running && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                {t('search.running')}
              </span>
            )}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {modeTab === 'macro'
              ? t('search.subtitle.macro')
              : t('search.subtitle.manual')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {running ? (
            <button
              onClick={stop}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              {t('search.stopPipeline')}
            </button>
          ) : (
            <>
              <div className="inline-flex rounded-lg overflow-hidden shadow-sm">
                <button
                  onClick={() => runMacro()}
                  disabled={busy}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  {t('search.autoCrawl')}
                </button>
                <button
                  onClick={() => setModeTab((m) => (m === 'macro' ? 'manual' : 'macro'))}
                  title={t('search.autoCrawlConfigTitle')}
                  className={cn(
                    'px-2.5 py-2 border-l border-violet-500/40 cursor-pointer transition inline-flex items-center gap-1 text-xs',
                    modeTab === 'macro'
                      ? 'bg-violet-500 text-white'
                      : 'bg-violet-700 hover:bg-violet-600 text-violet-100'
                  )}
                >
                  <Settings2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                onClick={() => runSearch(false)}
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Play className="w-3.5 h-3.5" />
                {t('search.searchPlusAi', { provider })}
              </button>
              <button
                onClick={() => runSearch(true)}
                disabled={busy}
                className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-zinc-200 border border-zinc-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5 text-emerald-400" />
                {t('search.aiOnly')}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 max-w-[1440px]">
          {/* Left: Configuration (8 cols) */}
          <div className="xl:col-span-8 space-y-5">
            {modeTab === 'manual' ? (
              <>
                {/* Provider Selector */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
                    {t('search.sourceSection')}
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {PROVIDERS.map((p) => {
                      const check = providerChecks?.[p.id]
                      const active = provider === p.id
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setProvider(p.id)}
                          className={cn(
                            'p-3.5 rounded-xl border text-left transition cursor-pointer',
                            active
                              ? 'bg-indigo-500/12 border-indigo-500/70 shadow-sm'
                              : 'bg-zinc-900/40 border-zinc-800/90 hover:border-zinc-700'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-zinc-100">
                              {p.name}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500">
                              {formatRelativeHours(check?.last_checked_at, lang)}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-500 mt-1">{t(p.descKey)}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Common Parameters Bar */}
                <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs text-zinc-400">{t('search.locationLabel')}</label>
                    {provider === 'freehire' || (provider === 'hirify' && hirifyMode === 'feeds') ? (
                      <div className="px-3 py-2 rounded-lg bg-zinc-950/70 border border-zinc-800/80 text-xs text-zinc-400">
                        {provider === 'freehire'
                          ? 'Worldwide (управляется фасетами FreeHire ниже)'
                          : 'Worldwide (управляется фильтрами Hirify Feeds)'}
                      </div>
                    ) : (
                      <>
                        <input
                          list="locations-list"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                        />
                        <datalist id="locations-list">
                          {(PROVIDER_LOCATIONS[provider] || PROVIDER_LOCATIONS.linkedin).map((loc) => (
                            <option key={loc} value={loc} />
                          ))}
                        </datalist>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {(PROVIDER_LOCATIONS[provider] || PROVIDER_LOCATIONS.linkedin).map((loc) => {
                            const active = location.trim().toLowerCase() === loc.toLowerCase()
                            return (
                              <button
                                key={loc}
                                type="button"
                                onClick={() => setLocation(loc)}
                                className={cn(
                                  'px-2 py-0.5 rounded-md text-[10px] border transition cursor-pointer',
                                  active
                                    ? 'bg-indigo-500/20 text-indigo-200 border-indigo-500/60'
                                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:border-zinc-700'
                                )}
                              >
                                {loc}
                              </button>
                            )
                          })}
                        </div>
                      </>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-zinc-400">{t('search.hoursOldLabel')}</label>
                    <input
                      type="number"
                      min={1}
                      max={168}
                      value={hoursOld}
                      onChange={(e) => setHoursOld(Number(e.target.value) || 4)}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-zinc-400">{t('search.aiLimitLabel')}</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={llmLimit}
                      onChange={(e) => setLlmLimit(Number(e.target.value) || 50)}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Provider-specific config: Hirify */}
                {provider === 'hirify' && (
                  <div className="p-5 rounded-xl bg-zinc-900/40 border border-indigo-500/30 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-indigo-300">
                        {t('search.hirify.title')}
                      </span>
                      <div className="inline-flex p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
                        <button
                          type="button"
                          onClick={() => setHirifyMode('feeds')}
                          className={cn(
                            'px-3 py-1 rounded-md cursor-pointer transition',
                            hirifyMode === 'feeds'
                              ? 'bg-indigo-600 text-white'
                              : 'text-zinc-400 hover:text-zinc-200'
                          )}
                        >
                          {t('search.hirify.modeFeeds')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHirifyMode('custom')}
                          className={cn(
                            'px-3 py-1 rounded-md cursor-pointer transition',
                            hirifyMode === 'custom'
                              ? 'bg-indigo-600 text-white'
                              : 'text-zinc-400 hover:text-zinc-200'
                          )}
                        >
                          {t('search.hirify.modeCustom')}
                        </button>
                      </div>
                    </div>

                    {hirifyMode === 'feeds' && (
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400">{t('search.hirify.savedFilter')}</label>
                        <select
                          value={hirifyFeedId}
                          onChange={(e) => setHirifyFeedId(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                        >
                          <option value="all_active">
                            {t('search.hirify.allActive')} {hirifyLoading ? t('search.hirify.loading') : ''}
                          </option>
                          {hirifyFeeds.map((f) => (
                            <option key={String(f.id)} value={String(f.id)}>
                              {f.name || f.title || `Feed #${f.id}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {/* Provider-specific config: FreeHire */}
                {provider === 'freehire' && (
                  <div className="p-5 rounded-xl bg-zinc-900/40 border border-cyan-500/30 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-semibold text-cyan-300">
                          FreeHire Facets
                        </span>
                        <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-cyan-950/70 text-cyan-200 border border-cyan-700/50">
                          {fhLoading
                            ? t('search.freehire.counting')
                            : t('search.freehire.jobsCount', { count: fhLiveTotal ?? '—' })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={fillProfileSkills}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-xs text-indigo-300 border border-zinc-800 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" /> {t('search.freehire.profileSkills')}
                        </button>
                        <button
                          type="button"
                          onClick={resetFreeHire}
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
                                    onClick={() => toggleSuggestedSkill(slug)}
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
                          onChange={(e) =>
                            setFhFacets((prev) => ({ ...prev, q: e.target.value }))
                          }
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
                )}

                {/* Search terms (LinkedIn / Upwork / Hirify custom) */}
                {provider !== 'freehire' &&
                  !(provider === 'hirify' && hirifyMode === 'feeds') && (
                    <div className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-zinc-200">
                          {t('search.termsLabel')}
                        </label>
                        {provider === 'linkedin' && (
                          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={easyApply}
                              onChange={(e) => setEasyApply(e.target.checked)}
                            />
                            {t('search.easyApplyOnly')}
                          </label>
                        )}
                      </div>
                      <textarea
                        rows={4}
                        value={searchTerms}
                        onChange={(e) => setSearchTerms(e.target.value)}
                        placeholder='("AI Engineer" OR "Agentic" OR "AI Agent"), (Java OR Kotlin OR Python)...'
                        className="w-full px-3 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 font-mono leading-relaxed focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  )}
              </>
            ) : !macro ? (
              <div className="p-10 text-center text-xs text-zinc-500">
                {t('search.macro.loading')}
              </div>
            ) : (
              /* Macro Settings Editor */
              <div className="space-y-5">
                {/* 1. Execution strategy */}
                <div className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-3">
                  <div className="text-xs font-semibold text-violet-300">
                    {t('search.macro.step1Title')}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setMacro({ ...macro, execution_mode: 'per_provider' })
                      }
                      className={cn(
                        'p-3.5 rounded-xl border text-left transition cursor-pointer',
                        macro.execution_mode === 'per_provider'
                          ? 'bg-violet-500/12 border-violet-500/60'
                          : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                      )}
                    >
                      <div className="text-xs font-semibold text-zinc-100">
                        {t('search.macro.perProviderTitle')}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        {t('search.macro.perProviderDesc')}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMacro({ ...macro, execution_mode: 'batch_all_then_llm' })
                      }
                      className={cn(
                        'p-3.5 rounded-xl border text-left transition cursor-pointer',
                        macro.execution_mode === 'batch_all_then_llm'
                          ? 'bg-violet-500/12 border-violet-500/60'
                          : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                      )}
                    >
                      <div className="text-xs font-semibold text-zinc-100">
                        {t('search.macro.batchTitle')}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        {t('search.macro.batchDesc')}
                      </div>
                    </button>
                  </div>
                </div>

                {/* 2. Depth & Limits */}
                <div className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-4">
                  <div className="text-xs font-semibold text-indigo-300">
                    {t('search.macro.step2Title')}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setMacro({ ...macro, hours_mode: 'auto_from_last_run' })
                      }
                      className={cn(
                        'p-3 rounded-xl border text-left transition cursor-pointer',
                        macro.hours_mode === 'auto_from_last_run'
                          ? 'bg-indigo-500/12 border-indigo-500/60'
                          : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                      )}
                    >
                      <div className="text-xs font-semibold text-zinc-100">
                        {t('search.macro.autoHoursTitle')}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {t('search.macro.autoHoursDesc')}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMacro({ ...macro, hours_mode: 'fixed' })}
                      className={cn(
                        'p-3 rounded-xl border text-left transition cursor-pointer',
                        macro.hours_mode === 'fixed'
                          ? 'bg-indigo-500/12 border-indigo-500/60'
                          : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                      )}
                    >
                      <div className="text-xs font-semibold text-zinc-100">
                        {t('search.macro.fixedHoursTitle')}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {t('search.macro.fixedHoursDesc')}
                      </div>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-400">{t('search.macro.defaultHours')}</label>
                      <input
                        type="number"
                        min={1}
                        max={168}
                        value={macro.default_hours_old}
                        onChange={(e) =>
                          setMacro({
                            ...macro,
                            default_hours_old: Number(e.target.value) || 8,
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-400">{t('search.macro.maxAutoHours')}</label>
                      <input
                        type="number"
                        min={2}
                        max={168}
                        value={macro.max_auto_hours_old}
                        onChange={(e) =>
                          setMacro({
                            ...macro,
                            max_auto_hours_old: Number(e.target.value) || 48,
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-400">{t('search.macro.resultsPerStep')}</label>
                      <input
                        type="number"
                        min={10}
                        max={200}
                        value={macro.results_wanted}
                        onChange={(e) =>
                          setMacro({
                            ...macro,
                            results_wanted: Number(e.target.value) || 50,
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-400">{t('search.macro.llmLimit')}</label>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={macro.llm_limit}
                        onChange={(e) =>
                          setMacro({
                            ...macro,
                            llm_limit: Number(e.target.value) || 50,
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Enabled Systems & Order */}
                <div className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-300">
                      {t('search.macro.step3Title')}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {t('search.macro.enabledCount', { enabled: enabledMacroCount, total: macro.steps.length })}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {macro.steps.map((step, idx) => {
                      const check = providerChecks?.[step.site]
                      const info = PROVIDERS.find((p) => p.id === step.site)
                      return (
                        <div
                          key={step.site}
                          className={cn(
                            'p-4 rounded-xl border transition space-y-3',
                            step.enabled
                              ? 'bg-zinc-950/90 border-zinc-700/80'
                              : 'bg-zinc-950/30 border-zinc-800/60 opacity-60'
                          )}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <label className="inline-flex items-center gap-3 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={step.enabled}
                                onChange={(e) =>
                                  updateMacroStep(idx, { enabled: e.target.checked })
                                }
                                className="w-4 h-4 rounded bg-zinc-900 border-zinc-700 text-violet-500"
                              />
                              <div>
                                <div className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
                                  <span>{info?.name || step.site}</span>
                                  <span className="text-[10px] font-mono text-zinc-500">
                                    {formatRelativeHours(check?.last_checked_at, lang)}
                                  </span>
                                </div>
                                <div className="text-[11px] text-zinc-500">
                                  {info ? t(info.descKey) : ''}
                                </div>
                              </div>
                            </label>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveMacroStep(idx, -1)}
                                className="p-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-400 disabled:opacity-30 cursor-pointer"
                                title={t('search.macro.moveUp')}
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === macro.steps.length - 1}
                                onClick={() => moveMacroStep(idx, 1)}
                                className="p-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-400 disabled:opacity-30 cursor-pointer"
                                title={t('search.macro.moveDown')}
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* LinkedIn locations & Easy Apply */}
                          {step.enabled && step.site === 'linkedin' && (
                            <div className="pt-2 border-t border-zinc-800/70 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] text-zinc-400">
                                  {t('search.macro.locationsLabel')}
                                </span>
                                <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(step.easy_apply)}
                                    onChange={(e) =>
                                      updateMacroStep(idx, {
                                        easy_apply: e.target.checked,
                                      })
                                    }
                                  />
                                  Easy Apply
                                </label>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {PROVIDER_LOCATIONS.linkedin.map((loc) => {
                                  const active = (step.locations || []).includes(loc)
                                  return (
                                    <button
                                      key={loc}
                                      type="button"
                                      onClick={() => toggleMacroStepLocation(idx, loc)}
                                      className={cn(
                                        'px-2 py-0.5 rounded-md text-[11px] border cursor-pointer transition',
                                        active
                                          ? 'bg-indigo-500/20 text-indigo-200 border-indigo-500/50'
                                          : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                                      )}
                                    >
                                      {loc}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          )}

                          {/* Hirify mode & feed */}
                          {step.enabled && step.site === 'hirify' && (
                            <div className="pt-2 border-t border-zinc-800/70 flex flex-wrap items-center gap-3 text-xs">
                              <select
                                value={step.hirify_mode || 'feeds'}
                                onChange={(e) =>
                                  updateMacroStep(idx, {
                                    hirify_mode: e.target.value as 'feeds' | 'custom',
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
                              >
                                <option value="feeds">{t('search.hirify.modeFeeds')}</option>
                                <option value="custom">{t('search.hirify.modeCustom')}</option>
                              </select>
                              {(step.hirify_mode || 'feeds') === 'feeds' && (
                                <select
                                  value={String(step.hirify_feed_id || 'all_active')}
                                  onChange={(e) =>
                                    updateMacroStep(idx, {
                                      hirify_feed_id:
                                        e.target.value === 'all_active'
                                          ? 'all_active'
                                          : Number(e.target.value) || e.target.value,
                                    })
                                  }
                                  className="flex-1 min-w-[200px] px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
                                >
                                  <option value="all_active">{t('search.hirify.allActive')}</option>
                                  {hirifyFeeds.map((f) => (
                                    <option key={String(f.id)} value={String(f.id)}>
                                      {f.name || f.title || `Feed #${f.id}`}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          )}

                          {/* FreeHire facets summary + shortcut */}
                          {step.enabled && step.site === 'freehire' && (
                            <div className="pt-2 border-t border-zinc-800/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <div className="text-cyan-300/90 space-x-2">
                                <span>
                                  {fhFacets.work_mode_remote_anywhere
                                    ? 'Worldwide (Remote Anywhere)'
                                    : (fhFacets.work_mode_remote_regions || []).length > 0
                                      ? `Regions: ${(fhFacets.work_mode_remote_regions || []).join(', ')}`
                                      : 'Remote (all regions)'}
                                </span>
                                {(fhFacets.skills || []).length > 0 && (
                                  <span className="text-zinc-400">
                                    • Skills: {(fhFacets.skills || []).slice(0, 5).join(', ')}
                                    {(fhFacets.skills || []).length > 5 ? '…' : ''}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setProvider('freehire')
                                  setModeTab('manual')
                                }}
                                className="px-2.5 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 cursor-pointer transition"
                              >
                                FreeHire Facets →
                              </button>
                            </div>
                          )}

                          {/* Upwork / Hirify custom locations */}
                          {step.enabled &&
                            (step.site === 'upwork' ||
                              (step.site === 'hirify' && step.hirify_mode === 'custom')) && (
                              <div className="pt-2 border-t border-zinc-800/70 space-y-2">
                                <span className="text-[11px] text-zinc-400">
                                  {t('search.macro.locationsLabel')}
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {(PROVIDER_LOCATIONS[step.site] || PROVIDER_LOCATIONS.linkedin).map((loc) => {
                                    const active = (step.locations || []).includes(loc)
                                    return (
                                      <button
                                        key={loc}
                                        type="button"
                                        onClick={() => toggleMacroStepLocation(idx, loc)}
                                        className={cn(
                                          'px-2 py-0.5 rounded-md text-[11px] border cursor-pointer transition',
                                          active
                                            ? 'bg-indigo-500/20 text-indigo-200 border-indigo-500/50'
                                            : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                                        )}
                                      >
                                        {loc}
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            )}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Macro Save / Save & Run buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setModeTab('manual')}
                    className="px-4 py-2 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 text-xs font-medium cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingMacro}
                      onClick={() => saveMacro(false)}
                      className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {t('search.macro.saveSettings')}
                    </button>
                    <button
                      type="button"
                      disabled={savingMacro || running}
                      onClick={() => saveMacro(true)}
                      className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {t('search.macro.saveAndRun')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Log Console (4 cols) */}
          <div className="xl:col-span-4 flex flex-col rounded-xl bg-zinc-900/40 border border-zinc-800/80 overflow-hidden min-h-[420px] xl:h-[calc(100vh-140px)] xl:sticky xl:top-0">
            <div className="px-4 py-3 border-b border-zinc-800/80 bg-zinc-900/60 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                {t('search.logTitle')}
              </div>
              <button
                onClick={onClearLogs}
                className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                title={t('search.clearLog')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <pre
              ref={logRef}
              className="flex-1 overflow-y-auto p-4 text-[11px] font-mono text-zinc-300 leading-relaxed whitespace-pre-wrap select-text bg-zinc-950/70"
            >
              {logs.length > 0
                ? logs.join('\n')
                : t('search.logEmpty')}
            </pre>
          </div>
        </div>
      </div>
    </div>
  )
}
