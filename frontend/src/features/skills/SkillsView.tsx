import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Calculator,
  Clock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { api } from '@/api/client'
import type { CandidateSkill, RecencyConfig, SkillCategory } from '@/api/types'
import { useI18n } from '@/i18n'

interface SkillsViewProps {
  onRescore: () => void
  rescoring: boolean
  onToast: (msg: string) => void
}

const DEFAULT_RECENCY_CONFIG: RecencyConfig = {
  enabled: true,
  tiers: [
    { max_years_ago: 2, multiplier: 1.0 },
    { max_years_ago: 5, multiplier: 0.7 },
    { max_years_ago: 8, multiplier: 0.45 },
  ],
  older_multiplier: 0.25,
}

function calcRecencyMultiplier(
  lastUsedYear?: number | null,
  recencyConfig?: RecencyConfig | null,
): number {
  if (lastUsedYear == null || Number.isNaN(lastUsedYear)) return 1.0
  const cfg = recencyConfig || DEFAULT_RECENCY_CONFIG
  if (!cfg.enabled) return 1.0
  const gap = Math.max(0, new Date().getFullYear() - lastUsedYear)
  const sorted = [...(cfg.tiers || DEFAULT_RECENCY_CONFIG.tiers)].sort(
    (a, b) => a.max_years_ago - b.max_years_ago,
  )
  for (const tier of sorted) {
    if (gap <= tier.max_years_ago) return tier.multiplier
  }
  return cfg.older_multiplier
}

function calcSkillPoints(
  years: number,
  cat?: SkillCategory,
  lastUsedYear?: number | null,
  recencyConfig?: RecencyConfig | null,
): number {
  const recency = calcRecencyMultiplier(lastUsedYear, recencyConfig)
  if (!cat) return Math.round(years * 2 * recency)
  if (cat.multiplier < 0 || cat.max_points < 0) return Math.round(cat.max_points)
  return Math.min(Math.round(years * cat.multiplier * recency), cat.max_points)
}

export function SkillsView({ onRescore, rescoring, onToast }: SkillsViewProps) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['skills-matrix'],
    queryFn: () => api.getSkillsMatrix(),
  })

  const [catModal, setCatModal] = useState<SkillCategory | null>(null)
  const [skillModal, setSkillModal] = useState<{
    skill: CandidateSkill
    aliasesText: string
  } | null>(null)
  const [recencyModalOpen, setRecencyModalOpen] = useState(false)
  const [recencyDraft, setRecencyDraft] = useState<RecencyConfig>(DEFAULT_RECENCY_CONFIG)
  const [savingRecency, setSavingRecency] = useState(false)

  useEffect(() => {
    if (data?.recency_config) {
      setRecencyDraft({
        enabled: data.recency_config.enabled,
        tiers: data.recency_config.tiers.map((t) => ({ ...t })),
        older_multiplier: data.recency_config.older_multiplier,
      })
    }
  }, [data?.recency_config])

  const activeRecencyConfig = data?.recency_config || DEFAULT_RECENCY_CONFIG

  const openRecencyModal = () => {
    const src = data?.recency_config || DEFAULT_RECENCY_CONFIG
    setRecencyDraft({
      enabled: src.enabled,
      tiers: src.tiers.map((t) => ({ ...t })),
      older_multiplier: src.older_multiplier,
    })
    setRecencyModalOpen(true)
  }

  const saveRecencySettings = async (cfg: RecencyConfig, closeOnSuccess = true) => {
    setSavingRecency(true)
    try {
      const res = await api.saveRecencyConfig(cfg)
      qc.invalidateQueries({ queryKey: ['skills-matrix'] })
      onToast(t('skills.recency.toastSaved', { count: res.updated_count }))
      if (closeOnSuccess) setRecencyModalOpen(false)
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setSavingRecency(false)
    }
  }

  const categories = data?.categories || []
  const skills = data?.skills || []

  const skillsByCat = useMemo(() => {
    const map: Record<string, CandidateSkill[]> = {}
    for (const c of categories) map[c.category_id] = []
    for (const s of skills) {
      if (!map[s.category_id]) map[s.category_id] = []
      map[s.category_id].push(s)
    }
    return map
  }, [categories, skills])

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!catModal || !catModal.category_id.trim() || !catModal.title.trim()) return
    try {
      await api.saveSkillCategory(catModal)
      qc.invalidateQueries({ queryKey: ['skills-matrix'] })
      setCatModal(null)
      onToast(t('skills.toast.categorySaved'))
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const deleteCategory = async (categoryId: string) => {
    if (!confirm(t('skills.confirm.deleteCategory', { id: categoryId }))) return
    try {
      await api.deleteSkillCategory(categoryId)
      qc.invalidateQueries({ queryKey: ['skills-matrix'] })
      onToast(t('skills.toast.categoryDeleted'))
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const saveSkill = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!skillModal) return
    const { skill, aliasesText } = skillModal
    if (!skill.skill_id.trim() || !skill.name.trim()) return
    try {
      await api.saveSkillItem({
        ...skill,
        aliases: aliasesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      })
      qc.invalidateQueries({ queryKey: ['skills-matrix'] })
      setSkillModal(null)
      onToast(t('skills.toast.skillSaved'))
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const deleteSkill = async (skillId: string) => {
    if (!confirm(t('skills.confirm.deleteSkill', { id: skillId }))) return
    try {
      await api.deleteSkillItem(skillId)
      qc.invalidateQueries({ queryKey: ['skills-matrix'] })
      onToast(t('skills.toast.skillDeleted'))
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const handleRecalcPoints = async () => {
    try {
      const res = await api.recalculateSkillPoints()
      qc.invalidateQueries({ queryKey: ['skills-matrix'] })
      onToast(t('skills.toast.recalculated', { count: res.updated_count }))
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const handleResetDefaults = async () => {
    if (!confirm(t('skills.confirm.reset'))) return
    try {
      await api.resetSkillsDefaults()
      qc.invalidateQueries({ queryKey: ['skills-matrix'] })
      onToast(t('skills.toast.reset'))
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950 p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-zinc-100">
            {t('skills.title', { count: skills.length })}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {t('skills.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              setCatModal({
                category_id: '',
                title: '',
                multiplier: 5,
                max_points: 30,
                sort_order: categories.length + 1,
              })
            }
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> {t('skills.addCategory')}
          </button>
          <button
            onClick={() => {
              const firstCat = categories[0]
              setSkillModal({
                skill: {
                  skill_id: '',
                  category_id: firstCat?.category_id || '',
                  name: '',
                  years_experience: 2,
                  weight_points: calcSkillPoints(2, firstCat),
                  is_primary: false,
                  aliases: [],
                },
                aliasesText: '',
              })
            }}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> {t('skills.addSkill')}
          </button>
          <button
            onClick={openRecencyModal}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-indigo-400" /> {t('skills.recency.button')}
          </button>
          <button
            onClick={handleRecalcPoints}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5" /> {t('skills.recalcPoints')}
          </button>
          <button
            onClick={handleResetDefaults}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {t('common.reset')}
          </button>
          <button
            onClick={onRescore}
            disabled={rescoring}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rescoring ? 'animate-spin' : ''}`} />
            {t('skills.rescoreJobs')}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-10 text-center text-xs text-zinc-500">{t('skills.loading')}</div>
      ) : (
        <div className="space-y-4 max-w-6xl">
          {categories.map((cat) => {
            const items = skillsByCat[cat.category_id] || []
            return (
              <div
                key={cat.category_id}
                className="rounded-xl bg-zinc-900/40 border border-zinc-800/80 overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-zinc-800/80 bg-zinc-900/60 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-semibold text-zinc-100">{cat.title}</span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-950 text-zinc-400 border border-zinc-800">
                      ×{cat.multiplier} / cap {cat.max_points}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() =>
                        setSkillModal({
                          skill: {
                            skill_id: '',
                            category_id: cat.category_id,
                            name: '',
                            years_experience: 2,
                            weight_points: calcSkillPoints(2, cat),
                            is_primary: false,
                            aliases: [],
                          },
                          aliasesText: '',
                        })
                      }
                      className="px-2 py-1 rounded text-[11px] text-indigo-300 hover:bg-zinc-800 cursor-pointer"
                    >
                      {t('skills.addSkillInline')}
                    </button>
                    <button
                      onClick={() => setCatModal({ ...cat })}
                      className="p-1.5 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteCategory(cat.category_id)}
                      className="p-1.5 rounded text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {items.length === 0 ? (
                  <div className="p-4 text-xs text-zinc-500">{t('skills.emptyCategory')}</div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-800/60 text-[11px] text-zinc-500">
                      <tr>
                        <th className="py-2 px-4">{t('skills.col.skill')}</th>
                        <th className="py-2 px-3 text-right">{t('skills.col.experience')}</th>
                        <th className="py-2 px-3 text-right">{t('skills.col.lastUsed')}</th>
                        <th className="py-2 px-3 text-right">{t('skills.col.points')}</th>
                        <th className="py-2 px-3">{t('skills.col.aliases')}</th>
                        <th className="py-2 px-4 text-right">{t('skills.col.actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/50">
                      {items.map((sk) => (
                        <tr key={sk.skill_id} className="hover:bg-zinc-900/50">
                          <td className="py-2 px-4 font-medium text-zinc-200 flex items-center gap-1.5">
                            {Boolean(sk.is_primary) && (
                              <span
                                title={t('skills.primaryTooltip')}
                                className="inline-flex shrink-0"
                              >
                                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                              </span>
                            )}
                            <span>{sk.name}</span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-zinc-400">
                            {sk.years_experience}y
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            {(() => {
                              if (sk.last_used_year == null) {
                                return <span className="text-zinc-600 font-mono">—</span>
                              }
                              const gap = Math.max(0, new Date().getFullYear() - sk.last_used_year)
                              const mult = calcRecencyMultiplier(sk.last_used_year, activeRecencyConfig)
                              const cls =
                                mult >= 0.95
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : mult >= 0.6
                                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                    : 'bg-zinc-800/80 text-zinc-400 border-zinc-700'
                              return (
                                <span
                                  title={`${sk.last_used_year} (×${mult})`}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono ${cls}`}
                                >
                                  <span>{sk.last_used_year}</span>
                                  <span className="opacity-75">
                                    {gap <= 2
                                      ? t('skills.recency.active')
                                      : t('skills.recency.yearsAgo', { years: gap })}
                                  </span>
                                  {activeRecencyConfig.enabled && mult !== 1.0 && (
                                    <span className="text-indigo-300 font-semibold">×{mult}</span>
                                  )}
                                </span>
                              )
                            })()}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-indigo-300 font-medium">
                            {sk.weight_points}
                          </td>
                          <td className="py-2 px-3 text-[11px] text-zinc-500 font-mono truncate max-w-md">
                            {(sk.aliases || []).join(', ') || '—'}
                          </td>
                          <td className="py-2 px-4 text-right whitespace-nowrap">
                            <button
                              onClick={() =>
                                setSkillModal({
                                  skill: { ...sk },
                                  aliasesText: (sk.aliases || []).join(', '),
                                })
                              }
                              className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer mr-1"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => deleteSkill(sk.skill_id)}
                              className="p-1 rounded text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Recency Config Modal */}
      {recencyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRecencyModalOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              saveRecencySettings(recencyDraft, true)
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-zinc-950 border border-zinc-800 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  {t('skills.recency.title')}
                </h3>
                <p className="text-[11px] font-mono text-zinc-500">
                  {t('skills.recency.formula')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecencyModalOpen(false)}
                className="p-1 text-zinc-400 hover:text-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={recencyDraft.enabled}
                onChange={(e) =>
                  setRecencyDraft({ ...recencyDraft, enabled: e.target.checked })
                }
              />
              {t('skills.recency.enabled')}
            </label>

            <div
              className={`space-y-2 text-xs ${
                recencyDraft.enabled ? '' : 'opacity-45 pointer-events-none'
              }`}
            >
              {recencyDraft.tiers.map((tier, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-500 font-mono">{t('skills.recency.upToYears')}</span>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={tier.max_years_ago}
                      onChange={(e) => {
                        const next = recencyDraft.tiers.map((item, i) =>
                          i === idx ? { ...item, max_years_ago: Number(e.target.value) } : item,
                        )
                        setRecencyDraft({ ...recencyDraft, tiers: next })
                      }}
                      className="w-16 px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-center font-mono text-zinc-100"
                    />
                    <span className="text-zinc-400">{t('skills.recency.yearsUnit')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-zinc-600">→</span>
                    <span className="text-indigo-400 font-mono">×</span>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="2"
                      value={tier.multiplier}
                      onChange={(e) => {
                        const next = recencyDraft.tiers.map((item, i) =>
                          i === idx ? { ...item, multiplier: Number(e.target.value) } : item,
                        )
                        setRecencyDraft({ ...recencyDraft, tiers: next })
                      }}
                      className="w-20 px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-center font-mono text-indigo-300"
                    />
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800">
                <span className="text-zinc-400">{t('skills.recency.older')}</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-600">→</span>
                  <span className="text-indigo-400 font-mono">×</span>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="2"
                    value={recencyDraft.older_multiplier}
                    onChange={(e) =>
                      setRecencyDraft({
                        ...recencyDraft,
                        older_multiplier: Number(e.target.value),
                      })
                    }
                    className="w-20 px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-center font-mono text-indigo-300"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  const resetCfg: RecencyConfig = {
                    enabled: DEFAULT_RECENCY_CONFIG.enabled,
                    tiers: DEFAULT_RECENCY_CONFIG.tiers.map((tier) => ({ ...tier })),
                    older_multiplier: DEFAULT_RECENCY_CONFIG.older_multiplier,
                  }
                  setRecencyDraft(resetCfg)
                  saveRecencySettings(resetCfg, false)
                }}
                disabled={savingRecency}
                className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
              >
                {t('common.reset')}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRecencyModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:bg-zinc-900 cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingRecency}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {t('skills.recency.saveAndRecalc')}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {catModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCatModal(null)}
        >
          <form
            onSubmit={saveCategory}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">{t('skills.catModal.title')}</h3>
              <button
                type="button"
                onClick={() => setCatModal(null)}
                className="p-1 text-zinc-400 hover:text-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">{t('skills.catModal.id')}</label>
                <input
                  required
                  value={catModal.category_id}
                  onChange={(e) =>
                    setCatModal({ ...catModal, category_id: e.target.value })
                  }
                  placeholder="ai_agentic"
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">{t('skills.catModal.name')}</label>
                <input
                  required
                  value={catModal.title}
                  onChange={(e) => setCatModal({ ...catModal, title: e.target.value })}
                  placeholder="AI & Agentic Systems"
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">{t('skills.catModal.multiplier')}</label>
                  <input
                    type="number"
                    step="0.5"
                    value={catModal.multiplier}
                    onChange={(e) =>
                      setCatModal({ ...catModal, multiplier: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">{t('skills.catModal.cap')}</label>
                  <input
                    type="number"
                    value={catModal.max_points}
                    onChange={(e) =>
                      setCatModal({ ...catModal, max_points: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">{t('skills.catModal.order')}</label>
                  <input
                    type="number"
                    value={catModal.sort_order}
                    onChange={(e) =>
                      setCatModal({ ...catModal, sort_order: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setCatModal(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:bg-zinc-900 cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
              >
                {t('common.save')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Skill Modal */}
      {skillModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSkillModal(null)}
        >
          <form
            onSubmit={saveSkill}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">{t('skills.skillModal.title')}</h3>
              <button
                type="button"
                onClick={() => setSkillModal(null)}
                className="p-1 text-zinc-400 hover:text-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">{t('skills.skillModal.category')}</label>
                <select
                  value={skillModal.skill.category_id}
                  onChange={(e) => {
                    const nextCatId = e.target.value
                    const nextCat = categories.find((c) => c.category_id === nextCatId)
                    setSkillModal({
                      ...skillModal,
                      skill: {
                        ...skillModal.skill,
                        category_id: nextCatId,
                        weight_points: calcSkillPoints(
                          skillModal.skill.years_experience,
                          nextCat,
                          skillModal.skill.last_used_year,
                          activeRecencyConfig,
                        ),
                      },
                    })
                  }}
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
                >
                  {categories.map((c) => (
                    <option key={c.category_id} value={c.category_id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">{t('skills.skillModal.id')}</label>
                  <input
                    required
                    value={skillModal.skill.skill_id}
                    onChange={(e) =>
                      setSkillModal({
                        ...skillModal,
                        skill: { ...skillModal.skill, skill_id: e.target.value },
                      })
                    }
                    placeholder="langgraph"
                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">{t('skills.skillModal.name')}</label>
                  <input
                    required
                    value={skillModal.skill.name}
                    onChange={(e) =>
                      setSkillModal({
                        ...skillModal,
                        skill: { ...skillModal.skill, name: e.target.value },
                      })
                    }
                    placeholder="LangGraph"
                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">{t('skills.skillModal.years')}</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={skillModal.skill.years_experience}
                    onChange={(e) => {
                      const nextYears = Number(e.target.value)
                      const currentCat = categories.find(
                        (c) => c.category_id === skillModal.skill.category_id,
                      )
                      setSkillModal({
                        ...skillModal,
                        skill: {
                          ...skillModal.skill,
                          years_experience: nextYears,
                          weight_points: calcSkillPoints(
                            nextYears,
                            currentCat,
                            skillModal.skill.last_used_year,
                            activeRecencyConfig,
                          ),
                        },
                      })
                    }}
                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">
                    {t('skills.skillModal.lastUsedYear')}
                  </label>
                  <input
                    type="number"
                    min="1990"
                    max="2100"
                    placeholder={t('skills.skillModal.lastUsedPlaceholder')}
                    value={skillModal.skill.last_used_year ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim()
                      const nextYear = raw === '' ? null : Number(raw)
                      const currentCat = categories.find(
                        (c) => c.category_id === skillModal.skill.category_id,
                      )
                      setSkillModal({
                        ...skillModal,
                        skill: {
                          ...skillModal.skill,
                          last_used_year: nextYear,
                          weight_points: calcSkillPoints(
                            skillModal.skill.years_experience,
                            currentCat,
                            nextYear,
                            activeRecencyConfig,
                          ),
                        },
                      })
                    }}
                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">{t('skills.skillModal.points')}</label>
                  <input
                    type="number"
                    value={skillModal.skill.weight_points}
                    onChange={(e) =>
                      setSkillModal({
                        ...skillModal,
                        skill: {
                          ...skillModal.skill,
                          weight_points: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(skillModal.skill.is_primary)}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      skill: { ...skillModal.skill, is_primary: e.target.checked },
                    })
                  }
                />
                {t('skills.skillModal.primary')}
              </label>
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">{t('skills.skillModal.aliases')}</label>
                <input
                  value={skillModal.aliasesText}
                  onChange={(e) =>
                    setSkillModal({ ...skillModal, aliasesText: e.target.value })
                  }
                  placeholder="langgraph, langchain, crewai"
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setSkillModal(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:bg-zinc-900 cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
              >
                {t('common.save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
