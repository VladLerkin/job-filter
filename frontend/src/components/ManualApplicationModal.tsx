import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { api } from '@/api/client'
import type { ApplicationStage } from '@/api/types'
import { useI18n } from '@/i18n'
import { APPLICATION_STAGES } from './ApplicationDrawer'

interface ManualApplicationModalProps {
  open: boolean
  onClose: () => void
  onCreated: () => void
  onToast: (msg: string) => void
}

export function ManualApplicationModal({
  open,
  onClose,
  onCreated,
  onToast,
}: ManualApplicationModalProps) {
  const { t } = useI18n()
  const [title, setTitle] = useState('')
  const [company, setCompany] = useState('')
  const [appliedAt, setAppliedAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [stage, setStage] = useState<ApplicationStage>('applied')
  const [site, setSite] = useState('telegram')
  const [workType, setWorkType] = useState<'remote' | 'hybrid' | 'onsite' | ''>('remote')
  const [salary, setSalary] = useState('')
  const [url, setUrl] = useState('')
  const [applyUrl, setApplyUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [recruiter, setRecruiter] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      onToast(t('manualApp.titleRequired'))
      return
    }
    setSubmitting(true)
    try {
      await api.createManualApplication({
        title: title.trim(),
        company: company.trim(),
        applied_at: appliedAt || null,
        application_stage: stage,
        site,
        work_type: workType || null,
        expected_salary: salary.trim() || null,
        url: url.trim() || null,
        apply_url: applyUrl.trim() || null,
        personal_notes: notes.trim() || null,
        recruiter_contact: recruiter.trim() || null,
      })
      onToast(t('manualApp.toastAdded'))
      setTitle('')
      setCompany('')
      setSalary('')
      setUrl('')
      setApplyUrl('')
      setNotes('')
      setRecruiter('')
      onCreated()
      onClose()
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-zinc-950 border border-zinc-800 shadow-2xl flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              {t('manualApp.title')}
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              {t('manualApp.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">{t('manualApp.jobTitle')}</label>
              <input
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Senior AI / Backend Engineer"
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">{t('manualApp.company')}</label>
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Acme Corp"
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('manualApp.appliedDate')}</label>
              <input
                type="date"
                value={appliedAt}
                onChange={(e) => setAppliedAt(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('manualApp.stage')}</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as ApplicationStage)}
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none"
              >
                {APPLICATION_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {t(st.labelKey)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('manualApp.source')}</label>
              <select
                value={site}
                onChange={(e) => setSite(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none"
              >
                <option value="telegram">Telegram</option>
                <option value="linkedin">LinkedIn</option>
                <option value="headhunter">HeadHunter</option>
                <option value="referral">Referral</option>
                <option value="hirify">Hirify</option>
                <option value="freehire">FreeHire</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('manualApp.expectedSalary')}</label>
              <input
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                placeholder="$5500 / 20k AED"
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('manualApp.workType')}</label>
              <select
                value={workType}
                onChange={(e) =>
                  setWorkType(e.target.value as 'remote' | 'hybrid' | 'onsite' | '')
                }
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none"
              >
                <option value="">{t('common.notSpecified')}</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">Onsite</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('manualApp.jobUrl')}</label>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('manualApp.atsUrl')}</label>
              <input
                value={applyUrl}
                onChange={(e) => setApplyUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('manualApp.notes')}</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('manualApp.recruiter')}</label>
              <textarea
                rows={2}
                value={recruiter}
                onChange={(e) => setRecruiter(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {submitting ? t('manualApp.submitting') : t('manualApp.submit')}
          </button>
        </div>
      </form>
    </div>
  )
}
