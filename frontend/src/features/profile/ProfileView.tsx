import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Download,
  Globe,
  Save,
  Upload,
} from 'lucide-react'
import { api } from '@/api/client'
import type { GeoPreferences } from '@/api/types'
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
    </div>
  )
}
