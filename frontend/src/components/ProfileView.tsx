import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  Download,
  FileUp,
  Globe,
  Loader2,
  Save,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { api } from '@/api/client'
import type { CvPdfAnalysisResponse, GeoPreferences } from '@/api/types'
import { cn } from '@/lib/utils'
import { useI18n } from '@/i18n'

interface ProfileViewProps {
  onToast: (msg: string) => void
}

const DEFAULT_GEO: GeoPreferences = {
  current_location: '',
  allowed_macro_regions: [],
  citizenships: [],
  relocation_policy: 'with_sponsorship_only',
  allow_worldwide_remote: true,
  allow_ru_remote: true,
  reject_single_foreign_country: true,
  reject_business_travel: true,
  custom_notes: '',
}

export function ProfileView({ onToast }: ProfileViewProps) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['candidate-profile'],
    queryFn: () => api.getCandidateProfile(),
  })

  const [profileText, setProfileText] = useState('')
  const [cvText, setCvText] = useState('')
  const [geo, setGeo] = useState<GeoPreferences>(DEFAULT_GEO)
  const [macroText, setMacroText] = useState('')
  const [citizenshipsText, setCitizenshipsText] = useState('')
  const [saving, setSaving] = useState(false)

  // PDF upload + diff modal state
  const [analyzingPdf, setAnalyzingPdf] = useState(false)
  const [analysis, setAnalysis] = useState<CvPdfAnalysisResponse | null>(null)
  const [selectedSkillIds, setSelectedSkillIds] = useState<Set<string>>(new Set())
  const [editedStructuredCv, setEditedStructuredCv] = useState('')
  const [diffTab, setDiffTab] = useState<'skills' | 'text'>('skills')
  const [optUpdateCv, setOptUpdateCv] = useState(true)
  const [optUpdateSkills, setOptUpdateSkills] = useState(true)
  const [optUpdateProfile, setOptUpdateProfile] = useState(false)
  const [optRescore, setOptRescore] = useState(true)
  const [applyingCv, setApplyingCv] = useState(false)

  useEffect(() => {
    if (!data) return
    setProfileText(data.profile_text || '')
    setCvText(data.cv_text || '')
    const g = { ...DEFAULT_GEO, ...(data.geo_preferences || {}) }
    setGeo(g)
    setMacroText((g.allowed_macro_regions || []).join(', '))
    setCitizenshipsText((g.citizenships || []).join(', '))
  }, [data])

  const handleSave = async () => {
    setSaving(true)
    try {
      const payloadGeo: GeoPreferences = {
        ...geo,
        allowed_macro_regions: macroText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        citizenships: citizenshipsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      }
      await api.saveCandidateProfile({
        profile_text: profileText,
        cv_text: cvText,
        geo_preferences: payloadGeo,
      })
      qc.invalidateQueries({ queryKey: ['candidate-profile'] })
      onToast(t('profile.toast.saved'))
    } catch (e) {
      onToast(t('common.saveError', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setSaving(false)
    }
  }

  const handleExportJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            profile_text: profileText,
            cv_text: cvText,
            geo_preferences: {
              ...geo,
              allowed_macro_regions: macroText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              citizenships: citizenshipsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            },
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'candidate_profile.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      if (typeof parsed.profile_text === 'string') setProfileText(parsed.profile_text)
      if (typeof parsed.cv_text === 'string') setCvText(parsed.cv_text)
      if (parsed.geo_preferences) {
        const g = { ...DEFAULT_GEO, ...parsed.geo_preferences }
        setGeo(g)
        setMacroText((g.allowed_macro_regions || []).join(', '))
        setCitizenshipsText((g.citizenships || []).join(', '))
      }
      onToast(t('profile.toast.jsonLoaded'))
    } catch {
      onToast(t('profile.toast.jsonError'))
    }
  }

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setAnalyzingPdf(true)
    try {
      const res = await api.uploadCvPdf(file)
      setAnalysis(res)
      setEditedStructuredCv(res.structured_cv || '')
      setSelectedSkillIds(
        new Set(
          res.skills_diff
            .filter((s) => s.status !== 'unchanged')
            .map((s) => s.skill_id)
        )
      )
      setDiffTab('skills')
    } catch (err) {
      onToast(t('profile.toast.pdfError', { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setAnalyzingPdf(false)
    }
  }

  const handleApplyAnalysis = async () => {
    if (!analysis) return
    setApplyingCv(true)
    try {
      const skillsToApply = analysis.skills_diff.filter((s) =>
        selectedSkillIds.has(s.skill_id)
      )
      const res = await api.applyCvAnalysis({
        update_cv_text: optUpdateCv,
        structured_cv: editedStructuredCv,
        update_profile_text: optUpdateProfile,
        candidate_summary: analysis.candidate_summary || '',
        apply_skills: optUpdateSkills,
        skills_to_apply: skillsToApply,
        rescore_jobs: optRescore,
      })
      qc.invalidateQueries({ queryKey: ['candidate-profile'] })
      qc.invalidateQueries({ queryKey: ['skills-matrix'] })
      qc.invalidateQueries({ queryKey: ['jobs'] })
      onToast(
        res.rescored
          ? t('profile.toast.appliedWithRescore', {
              skills: res.skills_applied,
              rescored: res.rescored,
            })
          : t('profile.toast.applied', { skills: res.skills_applied })
      )
      setAnalysis(null)
    } catch (e) {
      onToast(t('profile.toast.applyError', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setApplyingCv(false)
    }
  }

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950 p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-zinc-100">
            {t('profile.title')}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {t('profile.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition">
            <FileUp className="w-3.5 h-3.5" />
            {t('profile.uploadPdf')}
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={handlePdfUpload}
              className="hidden"
            />
          </label>
          <button
            onClick={handleExportJson}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> {t('profile.export')}
          </button>
          <label className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> {t('profile.import')}
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </label>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? t('common.saving') : t('profile.saveDb')}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-10 text-center text-xs text-zinc-500">{t('profile.loading')}</div>
      ) : (
        <div className="space-y-5 max-w-5xl">
          {/* Geo Preferences */}
          <div className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                <Globe className="w-4 h-4 text-indigo-400" />
                {t('profile.geo.title')}
              </div>
              <span className="text-[11px] text-zinc-500">
                {t('profile.geo.subtitle')}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">{t('profile.geo.currentLocation')}</label>
                <input
                  value={geo.current_location || ''}
                  onChange={(e) => setGeo((g) => ({ ...g, current_location: e.target.value }))}
                  placeholder="Georgia, Tbilisi (UTC+4)"
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">{t('profile.geo.macroRegions')}</label>
                <input
                  value={macroText}
                  onChange={(e) => setMacroText(e.target.value)}
                  placeholder="Georgia, Caucasus, Eastern Europe, EMEA"
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">{t('profile.geo.citizenship')}</label>
                <input
                  value={citizenshipsText}
                  onChange={(e) => setCitizenshipsText(e.target.value)}
                  placeholder="Russia"
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">{t('profile.geo.relocationPolicy')}</label>
                <select
                  value={geo.relocation_policy || 'with_sponsorship_only'}
                  onChange={(e) =>
                    setGeo((g) => ({
                      ...g,
                      relocation_policy: e.target
                        .value as GeoPreferences['relocation_policy'],
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none"
                >
                  <option value="with_sponsorship_only">
                    {t('profile.geo.relocation.sponsorship')}
                  </option>
                  <option value="no_relocation">{t('profile.geo.relocation.none')}</option>
                  <option value="open_to_relocation">{t('profile.geo.relocation.open')}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 text-xs text-zinc-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(geo.allow_worldwide_remote)}
                  onChange={(e) =>
                    setGeo((g) => ({ ...g, allow_worldwide_remote: e.target.checked }))
                  }
                />
                {t('profile.geo.allowWorldwide')}
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(geo.allow_ru_remote)}
                  onChange={(e) =>
                    setGeo((g) => ({ ...g, allow_ru_remote: e.target.checked }))
                  }
                />
                {t('profile.geo.allowRuRemote')}
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(geo.reject_single_foreign_country)}
                  onChange={(e) =>
                    setGeo((g) => ({
                      ...g,
                      reject_single_foreign_country: e.target.checked,
                    }))
                  }
                />
                {t('profile.geo.rejectSingleForeign')}
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(geo.reject_business_travel)}
                  onChange={(e) =>
                    setGeo((g) => ({ ...g, reject_business_travel: e.target.checked }))
                  }
                />
                {t('profile.geo.rejectBusinessTravel')}
              </label>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-zinc-400">
                {t('profile.geo.customNotes')}
              </label>
              <textarea
                rows={2}
                value={geo.custom_notes || ''}
                onChange={(e) => setGeo((g) => ({ ...g, custom_notes: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Profile & CV Textareas */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">
              {t('profile.profileTextLabel')}
            </label>
            <textarea
              rows={5}
              value={profileText}
              onChange={(e) => setProfileText(e.target.value)}
              className="w-full p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 text-xs font-mono text-zinc-200 leading-relaxed focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">
              {t('profile.cvTextLabel')}
            </label>
            <textarea
              rows={16}
              value={cvText}
              onChange={(e) => setCvText(e.target.value)}
              className="w-full p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 text-xs font-mono text-zinc-200 leading-relaxed focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      )}

      {/* PDF Analyzing Overlay */}
      {analyzingPdf && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-6 rounded-2xl bg-zinc-950 border border-zinc-800 text-center space-y-3 shadow-2xl">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
            <div className="text-sm font-semibold text-zinc-100">
              {t('profile.pdfAnalyzingTitle')}
            </div>
            <p className="text-xs text-zinc-400">
              {t('profile.pdfAnalyzingDesc')}
            </p>
          </div>
        </div>
      )}

      {/* CV Analysis Diff Modal */}
      {analysis && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-4xl w-full max-h-[90vh] rounded-2xl bg-zinc-950 border border-zinc-800 shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  {t('profile.diff.title')}
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                    {analysis.filename}
                  </span>
                </h3>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  {analysis.candidate_summary}
                </p>
              </div>
              <button
                onClick={() => setAnalysis(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-2.5 border-b border-zinc-800/80 flex items-center justify-between">
              <div className="inline-flex p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs">
                <button
                  onClick={() => setDiffTab('skills')}
                  className={cn(
                    'px-3 py-1 rounded-md cursor-pointer',
                    diffTab === 'skills' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                  )}
                >
                  {t('profile.diff.tabSkills', { count: analysis.skills_diff.length })}
                </button>
                <button
                  onClick={() => setDiffTab('text')}
                  className={cn(
                    'px-3 py-1 rounded-md cursor-pointer',
                    diffTab === 'text' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                  )}
                >
                  {t('profile.diff.tabText')}
                </button>
              </div>
              <span className="text-xs text-zinc-400">
                {t('profile.diff.selectedCount')} <strong className="text-zinc-100">{selectedSkillIds.size}</strong>
              </span>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {diffTab === 'skills' ? (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 text-[11px] text-zinc-500">
                    <tr>
                      <th className="py-2 w-8" />
                      <th className="py-2">{t('profile.diff.colStatus')}</th>
                      <th className="py-2">{t('profile.diff.colSkill')}</th>
                      <th className="py-2 text-right">{t('profile.diff.colYears')}</th>
                      <th className="py-2 text-right">{t('profile.diff.colPoints')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {analysis.skills_diff.map((s) => {
                      const checked = selectedSkillIds.has(s.skill_id)
                      return (
                        <tr key={s.skill_id} className="hover:bg-zinc-900/40">
                          <td className="py-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSelectedSkillIds((prev) => {
                                  const next = new Set(prev)
                                  if (e.target.checked) next.add(s.skill_id)
                                  else next.delete(s.skill_id)
                                  return next
                                })
                              }}
                            />
                          </td>
                          <td className="py-2">
                            <span
                              className={cn(
                                'text-[10px] px-1.5 py-0.5 rounded border uppercase',
                                s.status === 'new'
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : s.status === 'updated'
                                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                                    : 'bg-zinc-900 text-zinc-500 border-zinc-800'
                              )}
                            >
                              {s.status}
                            </span>
                          </td>
                          <td className="py-2">
                            <div className="font-medium text-zinc-200">{s.name}</div>
                            <div className="text-[11px] text-zinc-500">{s.category_id}</div>
                          </td>
                          <td className="py-2 text-right font-mono text-zinc-300">
                            {s.years_experience}
                          </td>
                          <td className="py-2 text-right font-mono text-indigo-300">
                            {s.weight_points}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              ) : (
                <textarea
                  rows={16}
                  value={editedStructuredCv}
                  onChange={(e) => setEditedStructuredCv(e.target.value)}
                  className="w-full p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-200 focus:outline-none"
                />
              )}
            </div>

            <div className="px-6 py-4 border-t border-zinc-800 space-y-3">
              <div className="flex flex-wrap gap-4 text-xs text-zinc-300">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={optUpdateCv}
                    onChange={(e) => setOptUpdateCv(e.target.checked)}
                  />
                  {t('profile.diff.optUpdateCv')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={optUpdateSkills}
                    onChange={(e) => setOptUpdateSkills(e.target.checked)}
                  />
                  {t('profile.diff.optUpdateSkills')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={optUpdateProfile}
                    onChange={(e) => setOptUpdateProfile(e.target.checked)}
                  />
                  {t('profile.diff.optUpdateProfile')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={optRescore}
                    onChange={(e) => setOptRescore(e.target.checked)}
                  />
                  {t('profile.diff.optRescore')}
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setAnalysis(null)}
                  className="px-4 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={handleApplyAnalysis}
                  disabled={applyingCv}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {applyingCv ? t('profile.diff.applying') : t('profile.diff.apply')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
