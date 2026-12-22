import { useEffect, useState } from 'react'
import {
  Calendar,
  Clock,
  ExternalLink,
  Mail,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { api } from '@/api/client'
import type {
  ApplicationStage,
  InterviewPlanStep,
  JobItem,
} from '@/api/types'
import { cn } from '@/lib/utils'
import { useI18n, type TranslationKey } from '@/i18n'

export const APPLICATION_STAGES: {
  id: ApplicationStage
  labelKey: TranslationKey
  activeClass: string
}[] = [
  { id: 'applied', labelKey: 'stage.applied', activeClass: 'bg-zinc-800 text-zinc-100 border-zinc-500' },
  { id: 'confirmed', labelKey: 'stage.confirmed', activeClass: 'bg-sky-500/20 text-sky-200 border-sky-500/60' },
  { id: 'ai_interview', labelKey: 'stage.ai_interview', activeClass: 'bg-violet-500/20 text-violet-200 border-violet-500/60' },
  { id: 'hr_interview', labelKey: 'stage.hr_interview', activeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/60' },
  { id: 'test_task', labelKey: 'stage.test_task', activeClass: 'bg-amber-500/20 text-amber-200 border-amber-500/60' },
  { id: 'tech_interview', labelKey: 'stage.tech_interview', activeClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-500/60' },
  { id: 'final_interview', labelKey: 'stage.final_interview', activeClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-500/60' },
  { id: 'offer', labelKey: 'stage.offer', activeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400' },
  { id: 'no_response', labelKey: 'stage.no_response', activeClass: 'bg-zinc-800 text-zinc-300 border-zinc-600' },
  { id: 'rejected_by_company', labelKey: 'stage.rejected_by_company', activeClass: 'bg-rose-500/20 text-rose-200 border-rose-500/60' },
]

const PLAN_STEP_TEMPLATES: { stage: string; titleKey: TranslationKey; shortKey: TranslationKey }[] = [
  { stage: 'ai_interview', titleKey: 'plan.tpl.ai_interview.title', shortKey: 'plan.tpl.ai_interview.short' },
  { stage: 'hr_interview', titleKey: 'plan.tpl.hr_interview.title', shortKey: 'plan.tpl.hr_interview.short' },
  { stage: 'test_task', titleKey: 'plan.tpl.test_task.title', shortKey: 'plan.tpl.test_task.short' },
  { stage: 'tech_interview', titleKey: 'plan.tpl.tech_interview.title', shortKey: 'plan.tpl.tech_interview.short' },
  { stage: 'final_interview', titleKey: 'plan.tpl.final_interview.title', shortKey: 'plan.tpl.final_interview.short' },
  { stage: 'offer', titleKey: 'plan.tpl.offer.title', shortKey: 'plan.tpl.offer.short' },
  { stage: 'custom', titleKey: 'plan.tpl.custom.title', shortKey: 'plan.tpl.custom.short' },
]

const REASON_PRESET_KEYS: TranslationKey[] = [
  'drawer.reasonPreset.1',
  'drawer.reasonPreset.2',
  'drawer.reasonPreset.3',
  'drawer.reasonPreset.4',
  'drawer.reasonPreset.5',
  'drawer.reasonPreset.6',
  'drawer.reasonPreset.7',
]

interface ApplicationDrawerProps {
  job: JobItem | null
  onClose: () => void
  onSaved: () => void
  onToast: (msg: string) => void
}

function addDaysIso(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function ApplicationDrawer({
  job,
  onClose,
  onSaved,
  onToast,
}: ApplicationDrawerProps) {
  const { t } = useI18n()
  const [stage, setStage] = useState<ApplicationStage>('applied')
  const [rejectedAfter, setRejectedAfter] = useState<string>('applied')
  const [followUpDate, setFollowUpDate] = useState('')
  const [followUpContact, setFollowUpContact] = useState('')
  const [appliedAt, setAppliedAt] = useState('')
  const [expectedSalary, setExpectedSalary] = useState('')
  const [workType, setWorkType] = useState<'remote' | 'hybrid' | 'onsite' | ''>('')
  const [applyUrl, setApplyUrl] = useState('')
  const [emailUrl, setEmailUrl] = useState('')
  const [feedback, setFeedback] = useState('')
  const [notes, setNotes] = useState('')
  const [recruiter, setRecruiter] = useState('')
  const [plan, setPlan] = useState<InterviewPlanStep[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!job) return
    setStage((job.application_stage as ApplicationStage) || 'applied')
    setRejectedAfter(job.rejected_after_stage || 'applied')
    setFollowUpDate(job.follow_up_date || '')
    setFollowUpContact(job.follow_up_contact || '')
    setAppliedAt(job.applied_at ? job.applied_at.slice(0, 10) : '')
    setExpectedSalary(job.expected_salary || '')
    setWorkType((job.work_type as 'remote' | 'hybrid' | 'onsite' | '') || '')
    setApplyUrl(job.apply_url || '')
    setEmailUrl(job.application_email_url || '')
    setFeedback(job.company_reject_reason || '')
    setNotes(job.personal_notes || '')
    setRecruiter(job.recruiter_contact || '')
    setPlan(job.interview_plan ? job.interview_plan.map((s) => ({ ...s })) : [])
  }, [job])

  if (!job) return null

  const addPlanStep = (stepStage: string, title: string) => {
    const hasActive = plan.some(
      (s) => s.status === 'scheduled' || s.status === 'awaiting_feedback'
    )
    setPlan((prev) => [
      ...prev,
      {
        stage: stepStage,
        title,
        status: !hasActive && prev.every((s) => s.status === 'passed') ? 'scheduled' : 'planned',
        date: '',
        notes: '',
      },
    ])
  }

  const updatePlanStep = (idx: number, patch: Partial<InterviewPlanStep>) => {
    setPlan((prev) => {
      const next = prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
      if (patch.status === 'passed') {
        const nextPlannedIdx = next.findIndex((s, i) => i > idx && s.status === 'planned')
        if (nextPlannedIdx !== -1) {
          next[nextPlannedIdx] = { ...next[nextPlannedIdx], status: 'scheduled' }
          const nextStage = next[nextPlannedIdx].stage as ApplicationStage
          if (APPLICATION_STAGES.some((st) => st.id === nextStage)) {
            setStage(nextStage)
          }
        }
      } else if (patch.status === 'scheduled' || patch.status === 'awaiting_feedback') {
        const curStage = next[idx].stage as ApplicationStage
        if (APPLICATION_STAGES.some((st) => st.id === curStage)) {
          setStage(curStage)
        }
      } else if (patch.status === 'failed') {
        setStage('rejected_by_company')
        if (next[idx].stage && next[idx].stage !== 'custom') {
          setRejectedAfter(next[idx].stage)
        }
      }
      return next
    })
  }

  const removePlanStep = (idx: number) => {
    setPlan((prev) => prev.filter((_, i) => i !== idx))
  }

  const openGmailLink = () => {
    const trimmed = emailUrl.trim()
    if (trimmed.includes('mail.google.com')) {
      window.open(trimmed, '_blank', 'noopener,noreferrer')
      return
    }
    const query = encodeURIComponent(job.company || job.title || '')
    window.open(`https://mail.google.com/mail/u/0/#search/${query}`, '_blank', 'noopener,noreferrer')
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await api.updateApplicationStage(job.job_id, {
        application_stage: stage,
        rejected_after_stage: stage === 'rejected_by_company' ? rejectedAfter : null,
        follow_up_date: followUpDate || null,
        follow_up_contact: followUpContact || null,
        applied_at: appliedAt || null,
        expected_salary: expectedSalary || null,
        work_type: workType || null,
        apply_url: applyUrl || null,
        application_email_url: emailUrl || null,
        company_reject_reason: feedback || null,
        personal_notes: notes || null,
        recruiter_contact: recruiter || null,
        interview_plan: plan,
      })
      onToast(t('drawer.saved'))
      onSaved()
      onClose()
    } catch (e) {
      onToast(t('common.saveError', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setSaving(false)
    }
  }

  const handleRemoveFromApplied = async () => {
    if (!job) return
    if (!window.confirm(t('drawer.confirmRemove', { name: job.company || job.title }))) {
      return
    }
    setSaving(true)
    try {
      await api.updateJobStatus(job.job_id, 'rejected', t('drawer.duplicateReason'))
      onToast(t('drawer.removed'))
      onSaved()
      onClose()
    } catch (e) {
      onToast(t('common.error', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-zinc-950 border-l border-zinc-800 h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1.5">
            <h2 className="text-sm font-semibold text-zinc-100 truncate">
              {job.title}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span>
                {job.company || t('common.unknown')} {job.site ? `• ${job.site}` : ''}
              </span>
              {job.url && (
                <a
                  href={job.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 text-[11px] font-medium transition"
                >
                  {t('drawer.openJob')} <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {applyUrl && applyUrl !== job.url && (
                <a
                  href={applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 text-[11px] font-medium transition"
                >
                  {t('drawer.atsForm')} <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {emailUrl.trim() ? (
                <a
                  href={emailUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium transition"
                >
                  <Mail className="w-3 h-3" />
                  {emailUrl.includes('#search/') && !emailUrl.includes('rfc822msgid')
                    ? t('drawer.gmailSearch')
                    : emailUrl.includes('mail.google.com')
                      ? t('drawer.gmailEmail')
                      : t('drawer.interviewLink')}{' '}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={openGmailLink}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-emerald-400 border border-zinc-800 text-[11px] font-medium cursor-pointer transition"
                  title={t('drawer.findInGmailTitle')}
                >
                  <Mail className="w-3 h-3" /> {t('drawer.findInGmail')} <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Stage Grid */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-300">
              {t('drawer.funnelStage')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {APPLICATION_STAGES.map((st) => {
                const active = stage === st.id
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStage(st.id)}
                    className={cn(
                      'px-2.5 py-2 rounded-lg border text-xs font-medium text-center transition cursor-pointer',
                      active
                        ? st.activeClass
                        : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    )}
                  >
                    {t(st.labelKey)}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Rejected After Stage */}
          {stage === 'rejected_by_company' && (
            <div className="p-3.5 rounded-xl bg-rose-950/25 border border-rose-500/30 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-rose-200">
                {t('drawer.rejectedAfterLabel')}
              </span>
              <select
                value={rejectedAfter}
                onChange={(e) => setRejectedAfter(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-rose-500/40 text-xs text-zinc-100 focus:outline-none"
              >
                <option value="applied">{t('drawer.rejectedAfter.applied')}</option>
                <option value="confirmed">{t('drawer.rejectedAfter.confirmed')}</option>
                <option value="ai_interview">{t('drawer.rejectedAfter.ai_interview')}</option>
                <option value="hr_interview">{t('drawer.rejectedAfter.hr_interview')}</option>
                <option value="test_task">{t('drawer.rejectedAfter.test_task')}</option>
                <option value="tech_interview">{t('drawer.rejectedAfter.tech_interview')}</option>
                <option value="final_interview">{t('drawer.rejectedAfter.final_interview')}</option>
                <option value="offer">{t('drawer.rejectedAfter.offer')}</option>
              </select>
            </div>
          )}

          {/* Follow-up */}
          <div className="p-4 rounded-xl bg-amber-950/15 border border-amber-500/25 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-5 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-amber-200 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Follow-up
                </label>
                <div className="flex items-center gap-1">
                  {[3, 7, 14].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setFollowUpDate(addDaysIso(d))}
                      className="px-1.5 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-[10px] font-mono text-amber-300 border border-zinc-800 cursor-pointer"
                    >
                      {t('common.daysShort', { days: d })}
                    </button>
                  ))}
                  {followUpDate && (
                    <button
                      type="button"
                      onClick={() => setFollowUpDate('')}
                      className="px-1.5 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-400 border border-zinc-800 cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-amber-500/30 text-xs text-zinc-100 font-mono focus:outline-none focus:border-amber-400"
              />
            </div>
            <div className="sm:col-span-7 space-y-1.5">
              <label className="text-xs font-medium text-amber-200">
                {t('drawer.followUpContactLabel')}
              </label>
              <input
                type="text"
                value={followUpContact}
                onChange={(e) => setFollowUpContact(e.target.value)}
                placeholder={t('drawer.followUpContactPlaceholder')}
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-amber-500/30 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Interview Plan */}
          <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-zinc-200">
                {t('drawer.interviewPlanTitle', { count: plan.length })}
              </div>
              <div className="flex flex-wrap gap-1">
                {PLAN_STEP_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.stage}
                    type="button"
                    onClick={() => addPlanStep(tpl.stage, t(tpl.titleKey))}
                    className="px-2 py-1 rounded-md bg-zinc-950 hover:bg-zinc-800 text-[11px] text-zinc-300 border border-zinc-800 inline-flex items-center gap-1 cursor-pointer transition"
                  >
                    <Plus className="w-2.5 h-2.5 text-indigo-400" />
                    {t(tpl.shortKey)}
                  </button>
                ))}
              </div>
            </div>

            {plan.length === 0 ? (
              <div className="text-[11px] text-zinc-500 py-1">
                {t('drawer.interviewPlanEmpty')}
              </div>
            ) : (
              <div className="space-y-2">
                {plan.map((step, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800/90 flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="text"
                      value={step.title}
                      onChange={(e) => updatePlanStep(idx, { title: e.target.value })}
                      className="flex-1 min-w-[130px] px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                    />
                    <select
                      value={step.status}
                      onChange={(e) =>
                        updatePlanStep(idx, {
                          status: e.target.value as InterviewPlanStep['status'],
                        })
                      }
                      className={cn(
                        'px-2 py-1 rounded bg-zinc-900 border text-xs focus:outline-none',
                        step.status === 'awaiting_feedback'
                          ? 'border-amber-500/40 text-amber-200'
                          : 'border-zinc-800 text-zinc-200'
                      )}
                    >
                      <option value="planned">{t('plan.status.planned')}</option>
                      <option value="scheduled">{t('plan.status.scheduled')}</option>
                      <option value="awaiting_feedback">
                        {t('plan.status.awaiting_feedback')}
                      </option>
                      <option value="passed">{t('plan.status.passed')}</option>
                      <option value="failed">{t('plan.status.failed')}</option>
                      <option value="skipped">{t('plan.status.skipped')}</option>
                    </select>
                    <input
                      type="date"
                      value={step.date || ''}
                      onChange={(e) => updatePlanStep(idx, { date: e.target.value })}
                      className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-zinc-300 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removePlanStep(idx)}
                      className="p-1 rounded text-zinc-500 hover:text-rose-400 hover:bg-zinc-900 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Date, Salary, Work Type */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-400 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> {t('drawer.appliedDate')}
              </label>
              <input
                type="date"
                value={appliedAt}
                onChange={(e) => setAppliedAt(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('drawer.expectedSalary')}</label>
              <input
                type="text"
                value={expectedSalary}
                onChange={(e) => setExpectedSalary(e.target.value)}
                placeholder="$5500 / 20k AED"
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('drawer.workType')}</label>
              <select
                value={workType}
                onChange={(e) =>
                  setWorkType(e.target.value as 'remote' | 'hybrid' | 'onsite' | '')
                }
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
              >
                <option value="">{t('common.notSpecified')}</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">Onsite</option>
              </select>
            </div>
          </div>

          {/* Links */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('drawer.atsUrl')}</label>
              <input
                type="text"
                value={applyUrl}
                onChange={(e) => setApplyUrl(e.target.value)}
                placeholder="https://jobs.ashbyhq.com/..."
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('drawer.emailUrl')}</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={emailUrl}
                  onChange={(e) => setEmailUrl(e.target.value)}
                  placeholder={t('drawer.emailUrlPlaceholder')}
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
                {emailUrl.trim() && !emailUrl.includes('mail.google.com') && (
                  <button
                    type="button"
                    onClick={openGmailLink}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-emerald-400 border border-zinc-800 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
                    title={t('drawer.findThreadsTitle')}
                  >
                    <Mail className="w-3.5 h-3.5" /> Gmail
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Feedback */}
          <div className="space-y-1.5">
            <label className="text-xs text-zinc-400">
              {t('drawer.feedbackLabel')}
            </label>
            <div className="flex flex-wrap gap-1">
              {REASON_PRESET_KEYS.map((key) => {
                const preset = t(key)
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFeedback(preset)}
                    className="px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-[11px] text-zinc-400 hover:text-zinc-200 border border-zinc-800 cursor-pointer"
                  >
                    {preset.length > 34 ? `${preset.slice(0, 34)}…` : preset}
                  </button>
                )
              })}
            </div>
            <textarea
              rows={2}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={t('drawer.feedbackPlaceholder')}
              className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Notes & Recruiter */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('drawer.notesLabel')}</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('drawer.notesPlaceholder')}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">{t('drawer.recruiterLabel')}</label>
              <textarea
                rows={3}
                value={recruiter}
                onChange={(e) => setRecruiter(e.target.value)}
                placeholder={t('drawer.recruiterPlaceholder')}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Stage History */}
          {job.application_stage_history && job.application_stage_history.length > 0 && (
            <div className="pt-3 border-t border-zinc-800/80 space-y-1.5">
              <div className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                {t('drawer.stageHistory')}
              </div>
              <div className="space-y-1">
                {job.application_stage_history.map((h, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-[11px] text-zinc-400 px-2.5 py-1 rounded bg-zinc-900/50"
                  >
                    <span className="font-medium text-zinc-300">{h.stage}</span>
                    <span className="font-mono text-zinc-500">
                      {h.at ? h.at.slice(0, 16).replace('T', ' ') : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-zinc-800 flex items-center justify-between gap-2 bg-zinc-950 shrink-0">
          <button
            type="button"
            onClick={handleRemoveFromApplied}
            disabled={saving}
            className="px-3 py-2 rounded-lg text-xs text-rose-400 hover:text-rose-200 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50"
            title={t('drawer.removeFromAppliedTitle')}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t('drawer.removeFromApplied')}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
