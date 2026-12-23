import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Mail,
  Plus,
  Save,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react'
import { api } from '@/api/client'
import type {
  ApplicationStage,
  InterviewPlanStep,
  JobItem,
} from '@/api/types'
import { cn } from '@/lib/utils'
import { useI18n, type TranslationKey } from '@/i18n'
import { APPLICATION_STAGES } from './ApplicationDrawer'

interface InterviewsViewProps {
  jobs: JobItem[]
  loading: boolean
  onRefresh: () => void
  onToast: (msg: string) => void
}

const INTERVIEW_STAGES = new Set<string>([
  'ai_interview',
  'hr_interview',
  'interview',
  'test_task',
  'tech_interview',
  'final_interview',
  'offer',
])

const SUB_FILTERS: { id: string; labelKey: TranslationKey; stages?: string[] }[] = [
  { id: 'all', labelKey: 'interviews.filter.all' },
  { id: 'ai_interview', labelKey: 'stage.ai_interview', stages: ['ai_interview'] },
  { id: 'hr_interview', labelKey: 'stage.hr_interview', stages: ['hr_interview', 'interview'] },
  { id: 'test_task', labelKey: 'stage.test_task', stages: ['test_task'] },
  { id: 'tech_interview', labelKey: 'stage.tech_interview', stages: ['tech_interview'] },
  { id: 'final_interview', labelKey: 'stage.final_interview', stages: ['final_interview'] },
  { id: 'offer', labelKey: 'stage.offer', stages: ['offer'] },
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

const STAGE_BADGE: Record<string, { labelKey: TranslationKey; cls: string }> = {
  ai_interview: { labelKey: 'stage.ai_interview', cls: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  hr_interview: { labelKey: 'stage.hr_interview', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  interview: { labelKey: 'stage.interview', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  test_task: { labelKey: 'stage.test_task', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  tech_interview: { labelKey: 'stage.tech_interview', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  final_interview: { labelKey: 'stage.final_interview', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  offer: { labelKey: 'stage.offer', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50' },
}

function addDaysIso(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function isOverdue(dateStr?: string | null): boolean {
  if (!dateStr) return false
  return dateStr <= new Date().toISOString().slice(0, 10)
}

export function InterviewsView({
  jobs,
  loading,
  onRefresh,
  onToast,
}: InterviewsViewProps) {
  const { t } = useI18n()
  const [subFilter, setSubFilter] = useState('all')
  const [onlyFollowUp, setOnlyFollowUp] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<'stages' | 'description'>('stages')

  // Editable state for selected interview
  const [stage, setStage] = useState<ApplicationStage>('hr_interview')
  const [rejectedAfter, setRejectedAfter] = useState('hr_interview')
  const [followUpDate, setFollowUpDate] = useState('')
  const [followUpContact, setFollowUpContact] = useState('')
  const [expectedSalary, setExpectedSalary] = useState('')
  const [workType, setWorkType] = useState<'remote' | 'hybrid' | 'onsite' | ''>('')
  const [emailUrl, setEmailUrl] = useState('')
  const [feedback, setFeedback] = useState('')
  const [notes, setNotes] = useState('')
  const [recruiter, setRecruiter] = useState('')
  const [plan, setPlan] = useState<InterviewPlanStep[]>([])
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  const interviewJobs = useMemo(() => {
    return jobs
      .filter((j) => INTERVIEW_STAGES.has(j.application_stage || ''))
      .sort((a, b) => {
        const aFu = a.follow_up_date || '9999-99-99'
        const bFu = b.follow_up_date || '9999-99-99'
        if (aFu !== bFu) return aFu.localeCompare(bFu)
        return (b.applied_at || '').localeCompare(a.applied_at || '')
      })
  }, [jobs])

  const countsByFilter = useMemo(() => {
    const map: Record<string, number> = { all: interviewJobs.length }
    for (const f of SUB_FILTERS) {
      if (!f.stages) continue
      map[f.id] = interviewJobs.filter((j) =>
        f.stages!.includes(j.application_stage || '')
      ).length
    }
    return map
  }, [interviewJobs])

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase()
    const activeDef = SUB_FILTERS.find((f) => f.id === subFilter)
    return interviewJobs.filter((j) => {
      if (activeDef?.stages && !activeDef.stages.includes(j.application_stage || '')) {
        return false
      }
      if (onlyFollowUp && !j.follow_up_date) return false
      if (!q) return true
      return (
        (j.title || '').toLowerCase().includes(q) ||
        (j.company || '').toLowerCase().includes(q) ||
        (j.personal_notes || '').toLowerCase().includes(q) ||
        (j.recruiter_contact || '').toLowerCase().includes(q)
      )
    })
  }, [interviewJobs, subFilter, onlyFollowUp, search])

  useEffect(() => {
    if (filteredJobs.length === 0) {
      setSelectedId(null)
      return
    }
    if (!selectedId || !filteredJobs.some((j) => j.job_id === selectedId)) {
      setSelectedId(filteredJobs[0].job_id)
    }
  }, [filteredJobs, selectedId])

  const selectedJob = useMemo(
    () => filteredJobs.find((j) => j.job_id === selectedId) || null,
    [filteredJobs, selectedId]
  )

  const descQuery = useQuery({
    queryKey: ['job-desc', selectedJob?.job_id],
    queryFn: () => api.getJobDescription(selectedJob!.job_id),
    enabled: Boolean(selectedJob && detailTab === 'description'),
    staleTime: 5 * 60 * 1000,
  })

  // Hydrate editor whenever selected job changes
  useEffect(() => {
    if (!selectedJob) return
    setStage((selectedJob.application_stage as ApplicationStage) || 'hr_interview')
    setRejectedAfter(selectedJob.rejected_after_stage || selectedJob.application_stage || 'hr_interview')
    setFollowUpDate(selectedJob.follow_up_date || '')
    setFollowUpContact(selectedJob.follow_up_contact || '')
    setExpectedSalary(selectedJob.expected_salary || '')
    setWorkType((selectedJob.work_type as 'remote' | 'hybrid' | 'onsite' | '') || '')
    setEmailUrl(selectedJob.application_email_url || '')
    setFeedback(selectedJob.company_reject_reason || '')
    setNotes(selectedJob.personal_notes || '')
    setRecruiter(selectedJob.recruiter_contact || '')
    setPlan(selectedJob.interview_plan ? selectedJob.interview_plan.map((s) => ({ ...s })) : [])
    setDirty(false)
  }, [selectedJob])

  const addPlanStep = (stepStage: string, title: string) => {
    setDirty(true)
    setPlan((prev) => {
      const hasScheduled = prev.some(
        (s) => s.status === 'scheduled' || s.status === 'awaiting_feedback'
      )
      return [
        ...prev,
        {
          stage: stepStage,
          title,
          status: !hasScheduled && prev.every((s) => s.status === 'passed') ? 'scheduled' : 'planned',
          date: '',
          notes: '',
        },
      ]
    })
  }

  const updatePlanStep = (idx: number, patch: Partial<InterviewPlanStep>) => {
    setDirty(true)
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
    setDirty(true)
    setPlan((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSave = async () => {
    if (!selectedJob) return
    setSaving(true)
    try {
      await api.updateApplicationStage(selectedJob.job_id, {
        application_stage: stage,
        rejected_after_stage: stage === 'rejected_by_company' ? rejectedAfter : null,
        follow_up_date: followUpDate || null,
        follow_up_contact: followUpContact || null,
        expected_salary: expectedSalary || null,
        work_type: workType || null,
        application_email_url: emailUrl || null,
        company_reject_reason: feedback || null,
        personal_notes: notes || null,
        recruiter_contact: recruiter || null,
        interview_plan: plan,
      })
      setDirty(false)
      onToast(t('interviews.saved'))
      onRefresh()
    } catch (e) {
      onToast(t('common.saveError', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setSaving(false)
    }
  }

  const followUpCount = useMemo(
    () => interviewJobs.filter((j) => Boolean(j.follow_up_date)).length,
    [interviewJobs]
  )

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-zinc-950">
      {/* Top Filter Bar */}
      <div className="px-4 py-2.5 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-zinc-900 border border-zinc-800/80 gap-0.5">
          {SUB_FILTERS.map((f) => {
            const active = subFilter === f.id
            const cnt = countsByFilter[f.id] ?? 0
            return (
              <button
                key={f.id}
                onClick={() => setSubFilter(f.id)}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer',
                  active
                    ? 'bg-zinc-800 text-zinc-100 shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                )}
              >
                <span>{t(f.labelKey)}</span>
                <span className="text-[11px] font-mono text-zinc-500">{cnt}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setOnlyFollowUp((v) => !v)}
            className={cn(
              'px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition cursor-pointer',
              onlyFollowUp
                ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
            )}
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            {t('applied.filter.followUp')}
            <span className="font-mono text-[11px]">{followUpCount}</span>
          </button>

          <div className="relative w-52">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('interviews.searchPlaceholder')}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* Master-Detail Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Left List */}
        <div className="w-[340px] xl:w-[380px] shrink-0 border-r border-zinc-800/80 overflow-y-auto divide-y divide-zinc-800/50">
          {loading ? (
            <div className="p-6 text-xs text-zinc-500 text-center">{t('common.loading')}</div>
          ) : filteredJobs.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <CalendarClock className="w-6 h-6 text-zinc-600 mx-auto" />
              <div className="text-xs font-medium text-zinc-300">
                {t('interviews.emptyTitle')}
              </div>
              <div className="text-[11px] text-zinc-500">
                {t('interviews.emptyHint')}
              </div>
            </div>
          ) : (
            filteredJobs.map((job) => {
              const isSelected = job.job_id === selectedId
              const badge = STAGE_BADGE[job.application_stage || '']
              const steps = job.interview_plan || []
              const passed = steps.filter((s) => s.status === 'passed').length
              const hasAwaiting = steps.some((s) => s.status === 'awaiting_feedback')
              const overdue = isOverdue(job.follow_up_date)

              return (
                <button
                  key={job.job_id}
                  type="button"
                  onClick={() => setSelectedId(job.job_id)}
                  className={cn(
                    'w-full text-left px-4 py-3.5 transition cursor-pointer block border-l-2 space-y-1.5',
                    isSelected
                      ? 'bg-zinc-900/90 border-l-emerald-500'
                      : 'bg-transparent border-l-transparent hover:bg-zinc-900/40'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    {badge && (
                      <span
                        className={cn(
                          'text-[10px] font-medium px-2 py-0.5 rounded-md border',
                          badge.cls
                        )}
                      >
                        {t(badge.labelKey)}
                      </span>
                    )}
                    {job.follow_up_date && (
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded',
                          overdue
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : 'text-amber-400'
                        )}
                      >
                        <Clock className="w-2.5 h-2.5" />
                        {job.follow_up_date}
                      </span>
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-zinc-100 line-clamp-1">
                        {job.company || t('common.unknown')}
                      </div>
                      <div className="text-xs text-zinc-400 line-clamp-1">{job.title}</div>
                    </div>
                    {job.url && (
                      <a
                        href={job.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title={t('interviews.openOriginalTitle')}
                        className="p-1 -mr-1 rounded text-zinc-500 hover:text-indigo-400 hover:bg-zinc-800 shrink-0 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-zinc-500">
                    {steps.length > 0 ? (
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        <span className="font-mono">
                          {t('interviews.stepsProgress', { passed, total: steps.length })}
                        </span>
                        {hasAwaiting && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px]">
                            {t('interviews.awaitingFeedbackBadge')}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span>{t('interviews.noPlan')}</span>
                    )}
                    {job.expected_salary && (
                      <span className="font-mono text-emerald-400">
                        {job.expected_salary}
                      </span>
                    )}
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Right Full Workspace Editor */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {!selectedJob ? (
            <div className="flex-1 flex items-center justify-center text-xs text-zinc-500">
              {t('interviews.selectPrompt')}
            </div>
          ) : (
            <>
              {/* Sticky Header */}
              <div className="px-6 py-4 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-zinc-950/95">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-zinc-500 shrink-0" />
                    <h2 className="text-base font-semibold text-zinc-100 truncate">
                      {selectedJob.company || t('common.unknown')}
                    </h2>
                    <span className="text-zinc-600">—</span>
                    <span className="text-sm text-zinc-300 truncate">
                      {selectedJob.title}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-zinc-500">
                    {selectedJob.url && (
                      <a
                        href={selectedJob.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 text-[11px] font-medium transition"
                      >
                        {t('drawer.openJob')} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {selectedJob.apply_url && selectedJob.apply_url !== selectedJob.url && (
                      <a
                        href={selectedJob.apply_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 text-[11px] font-medium transition"
                      >
                        {t('drawer.atsForm')} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {emailUrl.trim() ? (
                      <a
                        href={emailUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={
                          emailUrl.includes('#search/') && !emailUrl.includes('rfc822msgid')
                            ? t('interviews.gmailSearchTooltip')
                            : emailUrl.includes('mail.google.com')
                              ? t('interviews.gmailEmailTooltip')
                              : t('interviews.interviewLinkTooltip')
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium transition"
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
                      <a
                        href={`https://mail.google.com/mail/u/0/#search/${encodeURIComponent(
                          selectedJob.company || selectedJob.title || ''
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t('interviews.findCompanyGmailTooltip')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 text-emerald-400 border border-zinc-800 text-[11px] font-medium transition"
                      >
                        <Mail className="w-3 h-3" />
                        {t('drawer.findInGmail')} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {selectedJob.applied_at && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 ml-1">
                        <Calendar className="w-3 h-3" />
                        {t('interviews.appliedLabel', { date: selectedJob.applied_at.slice(0, 10) })}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setDetailTab('stages')}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition',
                        detailTab === 'stages'
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-400 hover:text-zinc-200'
                      )}
                    >
                      <CalendarClock className="w-3.5 h-3.5 text-emerald-400" />
                      {t('interviews.detailTab.stages')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTab('description')}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition',
                        detailTab === 'description'
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-400 hover:text-zinc-200'
                      )}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {t('inbox.detailTab.description')}
                    </button>
                  </div>

                  <button
                    onClick={handleSave}
                    disabled={saving}
                    className={cn(
                      'px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition shrink-0',
                      dirty
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    )}
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? t('common.saving') : dirty ? t('interviews.saveDirty') : t('common.save')}
                  </button>
                </div>
              </div>

              {/* Scrollable Editor Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-5 max-w-4xl">
                {detailTab === 'description' ? (
                  <div className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80">
                    {descQuery.isLoading ? (
                      <div className="text-xs text-zinc-500">{t('inbox.loadingDescription')}</div>
                    ) : descQuery.isError ? (
                      <div className="text-xs text-rose-400">
                        {t('inbox.errorDescription')}
                      </div>
                    ) : (
                      <div className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap font-sans">
                        {descQuery.data?.description || t('inbox.noDescription')}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                {/* Current Stage Pills */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-zinc-400">
                    {t('interviews.currentStage')}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {APPLICATION_STAGES.map((st) => {
                      const active = stage === st.id
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setStage(st.id)
                            setDirty(true)
                          }}
                          className={cn(
                            'px-2.5 py-2 rounded-lg border text-xs font-medium text-center transition cursor-pointer',
                            active
                              ? st.activeClass
                              : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                          )}
                        >
                          {t(st.labelKey)}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Follow-up Block */}
                <div className="p-4 rounded-xl bg-amber-950/15 border border-amber-500/25 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-amber-200 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> {t('interviews.followUpLabel')}
                      </label>
                      <div className="flex items-center gap-1">
                        {[3, 7, 14].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setFollowUpDate(addDaysIso(d))
                              setDirty(true)
                            }}
                            className="px-1.5 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-[10px] font-mono text-amber-300 border border-zinc-800 cursor-pointer"
                          >
                            {t('common.daysShort', { days: d })}
                          </button>
                        ))}
                        {followUpDate && (
                          <button
                            type="button"
                            onClick={() => {
                              setFollowUpDate('')
                              setDirty(true)
                            }}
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
                      onChange={(e) => {
                        setFollowUpDate(e.target.value)
                        setDirty(true)
                      }}
                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-amber-500/30 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div className="sm:col-span-7 space-y-1.5">
                    <label className="text-xs font-medium text-amber-200">
                      {t('interviews.followUpContactLabel')}
                    </label>
                    <input
                      type="text"
                      value={followUpContact}
                      onChange={(e) => {
                        setFollowUpContact(e.target.value)
                        setDirty(true)
                      }}
                      placeholder={t('interviews.followUpContactPlaceholder')}
                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-amber-500/30 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {/* Detailed Interview Plan */}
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
                    <div className="text-xs text-zinc-500 py-2">
                      {t('interviews.planEmpty')}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {plan.map((step, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-mono text-zinc-500 w-5">
                              {idx + 1}.
                            </span>
                            <input
                              type="text"
                              value={step.title}
                              onChange={(e) =>
                                updatePlanStep(idx, { title: e.target.value })
                              }
                              className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                            />
                            <select
                              value={step.status}
                              onChange={(e) =>
                                updatePlanStep(idx, {
                                  status: e.target.value as InterviewPlanStep['status'],
                                })
                              }
                              className={cn(
                                'px-2.5 py-1.5 rounded-lg bg-zinc-900 border text-xs focus:outline-none',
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
                              onChange={(e) =>
                                updatePlanStep(idx, { date: e.target.value })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-300 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => removePlanStep(idx)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-900 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={step.notes || ''}
                            onChange={(e) =>
                              updatePlanStep(idx, { notes: e.target.value })
                            }
                            placeholder={t('interviews.stepNotesPlaceholder')}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900/60 border border-zinc-800/80 text-xs text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Salary, Work Type, Email/Calendly Link */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-xs text-zinc-400 flex items-center gap-1">
                      <Wallet className="w-3 h-3" /> {t('drawer.expectedSalary')}
                    </label>
                    <input
                      value={expectedSalary}
                      onChange={(e) => {
                        setExpectedSalary(e.target.value)
                        setDirty(true)
                      }}
                      placeholder="$5500"
                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-xs text-zinc-400">{t('interviews.workTypeShort')}</label>
                    <select
                      value={workType}
                      onChange={(e) => {
                        setWorkType(e.target.value as 'remote' | 'hybrid' | 'onsite' | '')
                        setDirty(true)
                      }}
                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
                    >
                      <option value="">{t('common.notSpecified')}</option>
                      <option value="remote">Remote</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="onsite">Onsite</option>
                    </select>
                  </div>
                  <div className="sm:col-span-6 space-y-1">
                    <label className="text-xs text-zinc-400">
                      {t('interviews.emailUrlLabel')}
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        value={emailUrl}
                        onChange={(e) => {
                          setEmailUrl(e.target.value)
                          setDirty(true)
                        }}
                        placeholder={t('drawer.emailUrlPlaceholder')}
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
                      />
                      {emailUrl.trim() && !emailUrl.includes('mail.google.com') && (
                        <a
                          href={`https://mail.google.com/mail/u/0/#search/${encodeURIComponent(
                            selectedJob.company || selectedJob.title || ''
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={t('drawer.findThreadsTitle')}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-emerald-400 border border-zinc-800 text-xs inline-flex items-center gap-1 shrink-0 transition"
                        >
                          <Mail className="w-3.5 h-3.5" /> Gmail
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Feedback, Personal Notes, Recruiter */}
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">
                    {t('interviews.feedbackLabel')}
                  </label>
                  <textarea
                    rows={2}
                    value={feedback}
                    onChange={(e) => {
                      setFeedback(e.target.value)
                      setDirty(true)
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-zinc-400">{t('drawer.notesLabel')}</label>
                    <textarea
                      rows={4}
                      value={notes}
                      onChange={(e) => {
                        setNotes(e.target.value)
                        setDirty(true)
                      }}
                      placeholder={t('interviews.notesPlaceholder')}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-zinc-400">{t('drawer.recruiterLabel')}</label>
                    <textarea
                      rows={4}
                      value={recruiter}
                      onChange={(e) => {
                        setRecruiter(e.target.value)
                        setDirty(true)
                      }}
                      placeholder={t('drawer.recruiterPlaceholder')}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
