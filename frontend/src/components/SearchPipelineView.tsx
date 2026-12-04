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

interface SearchPipelineViewProps {
  running: boolean
  logs: string[]
  onClearLogs: () => void
  providerChecks?: Record<string, ProviderCheckInfo>
  onStarted: () => void
  onToast: (msg: string) => void
}

const PROVIDERS = [
  { id: 'linkedin', name: 'LinkedIn', desc: 'Булевы запросы и регион' },
  { id: 'hirify', name: 'Hirify', desc: 'Remote-first AI/IT фиды' },
  { id: 'freehire', name: 'FreeHire', desc: 'Прямые ATS с фасетами' },
  { id: 'upwork', name: 'Upwork', desc: 'Фриланс и B2B-контракты' },
] as const

const DEFAULT_LOCATIONS = [
  'EMEA',
  'Worldwide',
  'European Union',
  'United Kingdom',
  'Germany',
  'Netherlands',
  'Poland',
  'United States',
]

const EMPTY_FREEHIRE: FreeHireFacetsConfig = {
  ai_archetype: [],
  category: [],
  seniority: [],
  work_mode: ['remote'],
  regions: [],
  remote_anywhere: false,
  skills: [],
  skills_mode: 'or',
  reality: ['fresh'],
  posting_language: ['en'],
  exclude_recruiters: true,
  exclude_clearance: true,
  exclude_blacklisted_ats: true,
  q: '',
}

export function SearchPipelineView({
  running,
  logs,
  onClearLogs,
  providerChecks,
  onStarted,
  onToast,
}: SearchPipelineViewProps) {
  const [modeTab, setModeTab] = useState<'manual' | 'macro'>('manual')

  // Manual search state
  const [provider, setProvider] = useState<string>('linkedin')
  const [searchTerms, setSearchTerms] = useState('')
  const [location, setLocation] = useState('EMEA')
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
        if (
          search_settings.locations_by_provider &&
          search_settings.provider &&
          search_settings.locations_by_provider[search_settings.provider]
        ) {
          setLocation(search_settings.locations_by_provider[search_settings.provider])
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
          const saved = search_settings.freehire_facets as FreeHireFacetsConfig
          setFhFacets({ ...EMPTY_FREEHIRE, ...saved })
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
    key: 'ai_archetype' | 'category' | 'seniority' | 'work_mode' | 'regions',
    val: string
  ) => {
    setFhFacets((prev) => {
      const cur = prev[key] || []
      const next = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val]
      return { ...prev, [key]: next }
    })
  }

  const fillProfileSkills = async () => {
    try {
      const res = await api.getFreeHireProfileSkills()
      if (res.ok && res.skills.length > 0) {
        setFhSkillsText(res.skills.join(', '))
        setFhFacets((prev) => ({ ...prev, skills: res.skills }))
        onToast(`Подобрано навыков из профиля: ${res.skills.length}`)
      }
    } catch {
      onToast('Не удалось загрузить навыки из профиля')
    }
  }

  const resetFreeHire = async () => {
    try {
      const { defaults } = await api.getFreeHireDefaults()
      setFhFacets({ ...EMPTY_FREEHIRE, ...defaults })
      setFhSkillsText((defaults.skills || []).join(', '))
    } catch {
      setFhFacets(EMPTY_FREEHIRE)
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
          ? 'Пайплайн уже запущен'
          : enrichOnly
            ? 'Запущен AI-разбор необработанных вакансий'
            : `Запущен поиск (${provider}) + AI`
      )
      onStarted()
    } catch (e) {
      onToast(`Ошибка запуска: ${e instanceof Error ? e.message : String(e)}`)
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
          ? 'Пайплайн уже запущен'
          : 'Запущен авто-обход всех включенных систем'
      )
      onStarted()
    } catch (e) {
      onToast(`Ошибка макроса: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setBusy(false)
    }
  }

  const saveMacro = async (andRun: boolean) => {
    if (!macro) return
    setSavingMacro(true)
    try {
      const res = await api.saveMacroSettings(macro)
      setMacro(res.macro_settings)
      onToast('Настройки авто-обхода сохранены')
      setModeTab('manual')
      if (andRun) {
        await runMacro(res.macro_settings)
      }
    } catch (e) {
      onToast(`Ошибка сохранения: ${e instanceof Error ? e.message : String(e)}`)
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
    onToast('Отправлен сигнал остановки пайплайна')
  }

  const enabledMacroCount = macro?.steps.filter((s) => s.enabled).length ?? 0

  const renderFacetChips = (
    key: 'ai_archetype' | 'category' | 'seniority' | 'work_mode' | 'regions',
    label: string
  ) => {
    const counts = fhAvailable[key] || {}
    const selected = fhFacets[key] || []
    const entries = Object.entries(counts).slice(0, 14)
    if (entries.length === 0 && selected.length === 0) return null
    return (
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-zinc-400">{label}</div>
        <div className="flex flex-wrap gap-1.5">
          {entries.map(([val, cnt]) => {
            const active = selected.includes(val)
            return (
              <button
                key={val}
                type="button"
                onClick={() => toggleFacetValue(key, val)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] border transition cursor-pointer',
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/60'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:border-zinc-700'
                )}
              >
                {val} <span className="font-mono text-[10px] opacity-65">{cnt}</span>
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
            {modeTab === 'macro' ? 'Настройки авто-обхода (Макрос)' : 'Поиск вакансий и AI-скоринг'}
            {running && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                Выполняется
              </span>
            )}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {modeTab === 'macro'
              ? 'Выберите площадки, порядок обхода, стратегию и глубину поиска'
              : 'Настройка источников, фасетов FreeHire, фидов Hirify и запуск авто-обхода'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {running ? (
            <button
              onClick={stop}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              Остановить пайплайн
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
                  Авто-обход
                </button>
                <button
                  onClick={() => setModeTab((m) => (m === 'macro' ? 'manual' : 'macro'))}
                  title="Настроить какие площадки входят в авто-обход"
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
                Поиск + AI ({provider})
              </button>
              <button
                onClick={() => runSearch(true)}
                disabled={busy}
                className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-zinc-200 border border-zinc-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5 text-emerald-400" />
                Только AI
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
                    Источник вакансий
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
                              {formatRelativeHours(check?.last_checked_at)}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-500 mt-1">{p.desc}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Common Parameters Bar */}
                <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs text-zinc-400">Локация / Регион</label>
                    <input
                      list="locations-list"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                    />
                    <datalist id="locations-list">
                      {DEFAULT_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-zinc-400">Глубина (часов)</label>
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
                    <label className="text-xs text-zinc-400">AI лимит</label>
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
                        Настройки Hirify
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
                          По фильтрам (Feeds)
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
                          По строке поиска
                        </button>
                      </div>
                    </div>

                    {hirifyMode === 'feeds' && (
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400">Сохранённый фильтр</label>
                        <select
                          value={hirifyFeedId}
                          onChange={(e) => setHirifyFeedId(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                        >
                          <option value="all_active">
                            Все активные фильтры {hirifyLoading ? '(загрузка...)' : ''}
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
                          {fhLoading ? 'Считаем...' : `${fhLiveTotal ?? '—'} вакансий`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={fillProfileSkills}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-xs text-indigo-300 border border-zinc-800 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" /> Skills из профиля
                        </button>
                        <button
                          type="button"
                          onClick={resetFreeHire}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-xs text-zinc-400 hover:text-zinc-200 border border-zinc-800 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Сброс
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {renderFacetChips('ai_archetype', 'AI Archetype')}
                      {renderFacetChips('category', 'Category')}
                      {renderFacetChips('seniority', 'Seniority')}
                      {renderFacetChips('work_mode', 'Work Mode')}
                      <div className="md:col-span-2">
                        {renderFacetChips('regions', 'Remote Regions')}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-zinc-800/70">
                      <div className="md:col-span-8 space-y-1">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                          <span>Skills (слаги через запятую)</span>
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
                            <option value="or">Логика: OR (любой)</option>
                            <option value="and">Логика: AND (все)</option>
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
                      </div>
                      <div className="md:col-span-4 space-y-1">
                        <label className="text-xs text-zinc-400">Текстовый запрос q (опц.)</label>
                        <input
                          value={fhFacets.q || ''}
                          onChange={(e) =>
                            setFhFacets((prev) => ({ ...prev, q: e.target.value }))
                          }
                          placeholder="Ключевые слова..."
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
                        Только свежие (fresh)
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
                        Только EN
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(fhFacets.exclude_recruiters)}
                          onChange={(e) =>
                            setFhFacets((prev) => ({
                              ...prev,
                              exclude_recruiters: e.target.checked,
                            }))
                          }
                        />
                        Без рекрутеров
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(fhFacets.exclude_clearance)}
                          onChange={(e) =>
                            setFhFacets((prev) => ({
                              ...prev,
                              exclude_clearance: e.target.checked,
                            }))
                          }
                        />
                        Без clearance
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
                        Исключить ATS из ЧС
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
                          Поисковые запросы (через запятую)
                        </label>
                        {provider === 'linkedin' && (
                          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={easyApply}
                              onChange={(e) => setEasyApply(e.target.checked)}
                            />
                            Только Easy Apply
                          </label>
                        )}
                      </div>
                      <textarea
                        rows={4}
                        value={searchTerms}
                        onChange={(e) => setSearchTerms(e.target.value)}
                        placeholder='("Agentic" OR "AI Agent") (Python OR Java)...'
                        className="w-full px-3 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 font-mono leading-relaxed focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  )}
              </>
            ) : !macro ? (
              <div className="p-10 text-center text-xs text-zinc-500">
                Загрузка настроек авто-обхода...
              </div>
            ) : (
              /* Macro Settings Editor */
              <div className="space-y-5">
                {/* 1. Execution strategy */}
                <div className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-3">
                  <div className="text-xs font-semibold text-violet-300">
                    1. Стратегия обхода и AI-разбора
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
                        По каждой системе сразу (Рекомендуется)
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        Сбор → AI-скоринг → следующая площадка. Новые Top-вакансии появляются сразу после каждого борда.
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
                        Сначала собрать всё → затем общий AI
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        Быстро собирает карточки со всех включенных систем, а в конце запускает единый AI-разбор.
                      </div>
                    </button>
                  </div>
                </div>

                {/* 2. Depth & Limits */}
                <div className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-4">
                  <div className="text-xs font-semibold text-indigo-300">
                    2. Глубина поиска (Hours Old) и лимиты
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
                        Автоматически от последней проверки (+1ч)
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Считает время с прошлого запуска каждой площадки.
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
                        Фиксированное число часов для всех
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Всегда использует «Часов по умолч.» для всех систем.
                      </div>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-400">Часов по умолч.</label>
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
                      <label className="text-[11px] text-zinc-400">Макс. авто-часов</label>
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
                      <label className="text-[11px] text-zinc-400">Карточек / шаг</label>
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
                      <label className="text-[11px] text-zinc-400">Лимит AI</label>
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
                      3. Площадки в очереди авто-обхода (что включать)
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      Включено: {enabledMacroCount} из {macro.steps.length}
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
                                    {formatRelativeHours(check?.last_checked_at)}
                                  </span>
                                </div>
                                <div className="text-[11px] text-zinc-500">
                                  {info?.desc}
                                </div>
                              </div>
                            </label>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveMacroStep(idx, -1)}
                                className="p-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-400 disabled:opacity-30 cursor-pointer"
                                title="Выше в очереди"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === macro.steps.length - 1}
                                onClick={() => moveMacroStep(idx, 1)}
                                className="p-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-400 disabled:opacity-30 cursor-pointer"
                                title="Ниже в очереди"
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
                                  Локации для обхода:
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
                                {DEFAULT_LOCATIONS.map((loc) => {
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
                                <option value="feeds">По фильтрам (Feeds)</option>
                                <option value="custom">По строке поиска</option>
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
                                  <option value="all_active">Все активные фильтры</option>
                                  {hirifyFeeds.map((f) => (
                                    <option key={String(f.id)} value={String(f.id)}>
                                      {f.name || f.title || `Feed #${f.id}`}
                                    </option>
                                  ))}
                                </select>
                              )}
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
                    Отмена
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingMacro}
                      onClick={() => saveMacro(false)}
                      className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Сохранить настройки
                    </button>
                    <button
                      type="button"
                      disabled={savingMacro || running}
                      onClick={() => saveMacro(true)}
                      className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Сохранить и запустить обход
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
                Лог выполнения
              </div>
              <button
                onClick={onClearLogs}
                className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                title="Очистить лог"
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
                : 'Нажмите «Авто-обход» или «Поиск + AI», чтобы увидеть ход выполнения в реальном времени...'}
            </pre>
          </div>
        </div>
      </div>
    </div>
  )
}
