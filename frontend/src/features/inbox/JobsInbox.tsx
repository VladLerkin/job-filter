import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Bot,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  ShieldBan,
  Sparkles,
  Square,
  ThumbsDown,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import { api } from '@/api/client'
import type { JobItem, JobTab, JobsStats } from '@/api/types'
import { cn, extractDomain } from '@/lib/utils'
import { useI18n } from '@/i18n'

interface JobsInboxProps {
  tab: JobTab
  onTabChange: (tab: JobTab) => void
  jobs: JobItem[]
  stats?: JobsStats
  loading: boolean
  onMarkApplied: (job: JobItem) => void
  onRequestReject: (job: JobItem) => void
  onRestore: (job: JobItem) => void
  onBlacklist: (job: JobItem) => void
  onRefresh?: () => void
  onToast?: (msg: string) => void
  modalOpen: boolean
}

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null || score === undefined) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-zinc-800 text-zinc-400 border border-zinc-700/80">
        —
      </span>
    )
  }
  const style =
    score >= 70
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : score >= 60
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
        : score >= 50
          ? 'bg-orange-500/15 text-orange-300 border-orange-500/30'
          : 'bg-rose-500/15 text-rose-300 border-rose-500/30'

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border',
        style
      )}
    >
      {score}
    </span>
  )
}

export function JobsInbox({
  tab,
  onTabChange,
  jobs,
  stats,
  loading,
  onMarkApplied,
  onRequestReject,
  onRestore,
  onBlacklist,
  onRefresh,
  onToast,
  modalOpen,
}: JobsInboxProps) {
  const { t, lang } = useI18n()
  const [search, setSearch] = useState('')
  const [siteFilter, setSiteFilter] = useState<string>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<'ai' | 'description'>('ai')
  const [autoSubmit, setAutoSubmit] = useState(false)
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null)
  const [lastApplyBanner, setLastApplyBanner] = useState<{
    kind: 'success' | 'rejected' | 'warning' | 'error'
    text: string
  } | null>(null)

  const applierStatusQuery = useQuery({
    queryKey: ['auto-apply-status'],
    queryFn: () => api.getAutoApplyStatus(),
    refetchInterval: applyingJobId ? 2000 : 15000,
    staleTime: 1500,
  })

  const handleAutoApply = async (job: JobItem) => {
    if (applyingJobId) return
    setApplyingJobId(job.job_id)
    try {
      const res = await api.autoApplyJob(job.job_id, {
        auto_submit: autoSubmit,
        max_passes: 2,
        provider: 'agy',
      })
      if (res.marked_applied) {
        onRefresh?.()
        const msg = `✅ ${job.company || job.title}: отклик отправлен и отмечен как Applied`
        setLastApplyBanner({ kind: 'success', text: msg })
        onToast?.(msg)
      } else if (res.marked_closed || res.status === 'closed') {
        onRefresh?.()
        const msg = `🚫 ${job.company || job.title}: вакансия закрыта/в архиве${res.closed_reason ? ` (${res.closed_reason})` : ''} — вкладка закрыта, переведена в Rejected`
        setLastApplyBanner({ kind: 'rejected', text: msg })
        onToast?.(msg)
      } else if (res.marked_location_rejected || res.status === 'location_restricted') {
        onRefresh?.()
        const msg = `🌍 ${job.company || job.title}: ограничение по локации/разрешению${res.location_reason ? ` (${res.location_reason})` : ''} — вкладка закрыта, переведена в Rejected`
        setLastApplyBanner({ kind: 'rejected', text: msg })
        onToast?.(msg)
      } else {
        const msg = res.message || `⚠️ ${job.company || job.title}: проверь вкладку в Chrome`
        setLastApplyBanner({ kind: 'warning', text: msg })
        onToast?.(msg)
      }
    } catch (e) {
      const msg = `❌ Auto-Apply (${job.company || job.title}): ${e instanceof Error ? e.message : String(e)}`
      setLastApplyBanner({ kind: 'error', text: msg })
      onToast?.(msg)
    } finally {
      setApplyingJobId(null)
      applierStatusQuery.refetch()
    }
  }

  const handleStopAutoApply = async () => {
    try {
      await api.stopAutoApply()
      onToast?.('🛑 Остановка автозаполнения...')
    } catch (e) {
      onToast?.(`❌ ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const tabs: { id: JobTab; label: string; count?: number; dot?: string }[] = [
    { id: 'top', label: t('inbox.tab.top'), count: stats?.top_match, dot: 'bg-emerald-400' },
    { id: 'good', label: t('inbox.tab.good'), count: stats?.good_match, dot: 'bg-amber-400' },
    { id: 'fair', label: t('inbox.tab.fair'), count: stats?.fair_match, dot: 'bg-orange-400' },
    { id: 'pending', label: t('inbox.tab.pending'), count: stats?.pending_llm, dot: 'bg-zinc-400' },
    { id: 'rejected', label: t('inbox.tab.rejected'), count: stats?.rejected, dot: 'bg-rose-400' },
  ]

  const availableSites = useMemo(() => {
    const set = new Set<string>()
    for (const j of jobs) {
      if (j.site) set.add(j.site.toLowerCase())
    }
    return Array.from(set).sort()
  }, [jobs])

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return jobs.filter((j) => {
      if (siteFilter !== 'all' && (j.site || '').toLowerCase() !== siteFilter) {
        return false
      }
      if (!q) return true
      const skills = [
        ...(j.score_details?.matched_skills || []),
        ...(j.enrichment?.tech_stack || []),
      ]
        .join(' ')
        .toLowerCase()
      return (
        (j.title || '').toLowerCase().includes(q) ||
        (j.company || '').toLowerCase().includes(q) ||
        (j.location || '').toLowerCase().includes(q) ||
        skills.includes(q)
      )
    })
  }, [jobs, search, siteFilter])

  // Keep selectedId valid when list changes
  useEffect(() => {
    if (filteredJobs.length === 0) {
      setSelectedId(null)
      return
    }
    if (!selectedId || !filteredJobs.some((j) => j.job_id === selectedId)) {
      setSelectedId(filteredJobs[0].job_id)
    }
  }, [filteredJobs, selectedId])

  // Reset detail tab when selecting another job
  useEffect(() => {
    setDetailTab('ai')
  }, [selectedId])

  const selectedIndex = useMemo(
    () => filteredJobs.findIndex((j) => j.job_id === selectedId),
    [filteredJobs, selectedId]
  )
  const selectedJob = selectedIndex >= 0 ? filteredJobs[selectedIndex] : null

  const openJobUrl = (job: JobItem, useApply = false) => {
    const targetUrl = (useApply && job.apply_url) || job.url
    if (!targetUrl) return
    api.recordJobOpened(job.job_id).catch(() => {})
    window.open(targetUrl, '_blank', 'noopener,noreferrer')
  }

  // Keyboard shortcuts: J/K navigation, O open, A applied, X reject
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (modalOpen) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (e.key === 'j' || e.key === 'ArrowDown') {
        if (filteredJobs.length === 0) return
        e.preventDefault()
        const next = Math.min(filteredJobs.length - 1, Math.max(0, selectedIndex + 1))
        setSelectedId(filteredJobs[next].job_id)
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        if (filteredJobs.length === 0) return
        e.preventDefault()
        const prev = Math.max(0, selectedIndex - 1)
        setSelectedId(filteredJobs[prev].job_id)
      } else if (e.key === 'o' && selectedJob) {
        e.preventDefault()
        openJobUrl(selectedJob, Boolean(selectedJob.apply_url))
      } else if (e.key === 'a' && selectedJob && tab !== 'applied') {
        e.preventDefault()
        onMarkApplied(selectedJob)
      } else if (e.key === 'x' && selectedJob && tab !== 'rejected') {
        e.preventDefault()
        onRequestReject(selectedJob)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [filteredJobs, selectedIndex, selectedJob, modalOpen, tab, onMarkApplied, onRequestReject])

  // Lazy load full description only when user switches to Description tab
  const descQuery = useQuery({
    queryKey: ['job-desc', selectedJob?.job_id],
    queryFn: () => api.getJobDescription(selectedJob!.job_id),
    enabled: Boolean(selectedJob && detailTab === 'description'),
    staleTime: 5 * 60 * 1000,
  })

  const enrichment = selectedJob?.enrichment || {}
  const fitSummary =
    lang === 'en'
      ? enrichment.resume_fit?.summary_en || enrichment.resume_fit?.summary
      : enrichment.resume_fit?.summary || enrichment.resume_fit?.summary_en
  const scoreDetails = selectedJob?.score_details || {}
  const matchedSkills =
    scoreDetails.matched_skills || enrichment.resume_fit?.matched_required || []
  const missingSkills =
    scoreDetails.missing_skills || enrichment.resume_fit?.missing_required || []
  const breakdown = scoreDetails.breakdown || []
  const atsDomain =
    selectedJob?.ats_domain ||
    extractDomain(selectedJob?.apply_url) ||
    extractDomain(selectedJob?.url)

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-zinc-950">
      {lastApplyBanner && (
        <div
          className={cn(
            'shrink-0 px-4 py-2 border-b flex items-center justify-between gap-3 text-xs',
            lastApplyBanner.kind === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : lastApplyBanner.kind === 'rejected'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                : lastApplyBanner.kind === 'error'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-100'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
          )}
        >
          <span className="truncate font-medium">{lastApplyBanner.text}</span>
          <button
            type="button"
            onClick={() => setLastApplyBanner(null)}
            className="p-0.5 rounded hover:bg-white/10 transition cursor-pointer shrink-0"
            title="Закрыть"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Toolbar: Tabs + Search + Site Filter */}
      <div className="px-4 py-2.5 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 bg-zinc-950/90 shrink-0">
        {/* Segmented tabs */}
        <div className="inline-flex items-center p-1 rounded-xl bg-zinc-900 border border-zinc-800/80 gap-0.5">
          {tabs.map((t) => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                onClick={() => {
                  onTabChange(t.id)
                  setSiteFilter('all')
                }}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer',
                  active
                    ? 'bg-zinc-800 text-zinc-100 shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                )}
              >
                {t.dot && <span className={cn('w-1.5 h-1.5 rounded-full', t.dot)} />}
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span className="text-[11px] font-mono text-zinc-500">{t.count}</span>
                )}
              </button>
            )
          })}
        </div>

        {/* Search + Site filter */}
        <div className="flex items-center gap-2 flex-1 max-w-md justify-end">
          {availableSites.length > 1 && (
            <div className="hidden xl:flex items-center gap-1">
              <button
                onClick={() => setSiteFilter('all')}
                className={cn(
                  'px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer',
                  siteFilter === 'all'
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                )}
              >
                {t('common.all')}
              </button>
              {availableSites.map((site) => (
                <button
                  key={site}
                  onClick={() => setSiteFilter(site)}
                  className={cn(
                    'px-2 py-1 rounded-md text-[11px] font-medium uppercase transition cursor-pointer',
                    siteFilter === site
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {site}
                </button>
              ))}
            </div>
          )}

          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('inbox.searchPlaceholder')}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* Master-Detail Split View */}
      <div className="flex-1 flex min-h-0">
        {/* Left List Pane */}
        <div className="w-[380px] xl:w-[420px] shrink-0 border-r border-zinc-800/80 overflow-y-auto divide-y divide-zinc-800/50">
          {loading ? (
            <div className="p-6 text-xs text-zinc-500 text-center">{t('inbox.loading')}</div>
          ) : filteredJobs.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="text-xs font-medium text-zinc-300">{t('inbox.emptyTitle')}</div>
              <div className="text-[11px] text-zinc-500">
                {t('inbox.emptyHint')}
              </div>
            </div>
          ) : (
            filteredJobs.map((job) => {
              const isSelected = job.job_id === selectedId
              return (
                <button
                  key={job.job_id}
                  type="button"
                  onClick={() => setSelectedId(job.job_id)}
                  className={cn(
                    'w-full text-left px-4 py-3 transition cursor-pointer block border-l-2',
                    isSelected
                      ? 'bg-zinc-900/90 border-l-indigo-500'
                      : 'bg-transparent border-l-transparent hover:bg-zinc-900/40'
                  )}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ScoreBadge score={job.score} />
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                        {job.site || 'linkedin'}
                      </span>
                      {job.is_bad_board && (
                        <span
                          title={job.bad_board_reason || t('inbox.badBoardTooltip')}
                          className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30"
                        >
                          <AlertTriangle className="w-2.5 h-2.5" /> {t('inbox.badBoardBadge')}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-zinc-500 font-mono shrink-0">
                      {job.date_posted || ''}
                    </span>
                  </div>

                  <div className="text-[13px] font-semibold text-zinc-100 leading-snug line-clamp-1">
                    {job.title}
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate">{job.company || 'Unknown'}</span>
                    {job.salary && (
                      <span className="text-[11px] font-mono text-emerald-400 shrink-0">
                        {job.salary}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 mt-1.5 text-[11px] text-zinc-500 truncate">
                    {job.location && job.location !== 'None' && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{job.location}</span>
                      </span>
                    )}
                    {job.tier && (
                      <span className="px-1.5 py-0.2 rounded bg-zinc-800/70 text-zinc-400 shrink-0">
                        {job.tier}
                      </span>
                    )}
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Right Detail Pane */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-zinc-950">
          {!selectedJob ? (
            <div className="flex-1 flex items-center justify-center text-xs text-zinc-500">
              {t('inbox.selectPrompt')}
            </div>
          ) : (
            <>
              {/* Sticky Job Header & Action Bar */}
              <div className="px-6 py-4 border-b border-zinc-800/80 space-y-3 shrink-0 bg-zinc-950/95">
                {selectedJob.is_bad_board && (
                  <div className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>
                      {t('inbox.badBoardBanner')} (<span className="font-mono">{atsDomain}</span>):{' '}
                      {selectedJob.bad_board_reason || t('inbox.badBoardFallbackReason')}
                    </span>
                  </div>
                )}

                {selectedJob.rejection_reason_display && (
                  <div className="px-3 py-2 rounded-lg bg-amber-950/40 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
                    <span className="font-medium">{t('inbox.rejectionReasonLabel')}</span>
                    <span>{selectedJob.rejection_reason_display}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <ScoreBadge score={selectedJob.score} />
                      {selectedJob.tier && (
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800">
                          {selectedJob.tier}
                        </span>
                      )}
                      {selectedJob.seniority_level && (
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-400 border border-zinc-800">
                          {selectedJob.seniority_level}
                        </span>
                      )}
                      {selectedJob.salary && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          <Wallet className="w-3 h-3" /> {selectedJob.salary}
                        </span>
                      )}
                    </div>

                    <h1 className="text-lg font-semibold text-zinc-100 leading-snug pt-0.5">
                      {selectedJob.title}
                    </h1>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                      <span className="inline-flex items-center gap-1.5 text-zinc-200 font-medium">
                        <Building2 className="w-3.5 h-3.5 text-zinc-500" />
                        {selectedJob.company || 'Unknown'}
                      </span>
                      {selectedJob.location && selectedJob.location !== 'None' && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                          {selectedJob.location}
                        </span>
                      )}
                      {atsDomain && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500">
                          <Globe className="w-3.5 h-3.5" />
                          {atsDomain}
                        </span>
                      )}
                      {selectedJob.date_posted && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500">
                          <Calendar className="w-3.5 h-3.5" />
                          {selectedJob.date_posted}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openJobUrl(selectedJob, false)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      {t('inbox.action.open')} <ExternalLink className="w-3.5 h-3.5" />
                    </button>

                    {selectedJob.apply_url && (
                      <button
                        onClick={() => openJobUrl(selectedJob, true)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        {t('inbox.action.directApply')}
                      </button>
                    )}

                    {tab !== 'applied' && (
                      applyingJobId === selectedJob.job_id ? (
                        <button
                          onClick={handleStopAutoApply}
                          className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-200 border border-rose-500/40 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>
                            {applierStatusQuery.data?.current_step
                              ? `Step ${applierStatusQuery.data.current_step}/${applierStatusQuery.data.total_steps}`
                              : 'Auto-Apply...'}
                          </span>
                          <Square className="w-3 h-3 fill-current" />
                        </button>
                      ) : (
                        <button
                          onClick={() => handleAutoApply(selectedJob)}
                          disabled={Boolean(applyingJobId)}
                          title={
                            applierStatusQuery.data?.online
                              ? 'Открыть в Chrome, заполнить форму через job-auto-applier (agy)'
                              : applierStatusQuery.data?.can_autostart
                                ? 'job-auto-applier запустится автоматически при нажатии'
                                : 'job-auto-applier не запущен (localhost:3000)'
                          }
                          className={cn(
                            'px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition border cursor-pointer disabled:opacity-50',
                            applierStatusQuery.data?.online || applierStatusQuery.data?.can_autostart
                              ? 'bg-violet-600 hover:bg-violet-500 text-white border-violet-500/60'
                              : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-400 border-zinc-700'
                          )}
                        >
                          <Bot className="w-3.5 h-3.5" />
                          Auto-Apply
                          <span
                            className={cn(
                              'w-1.5 h-1.5 rounded-full',
                              applierStatusQuery.data?.online
                                ? 'bg-emerald-300'
                                : applierStatusQuery.data?.can_autostart
                                  ? 'bg-amber-300'
                                  : 'bg-zinc-500'
                            )}
                          />
                        </button>
                      )
                    )}

                    {tab !== 'applied' && (
                      <button
                        onClick={() => onMarkApplied(selectedJob)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t('inbox.action.applied')}
                        <kbd className="ml-0.5 text-[10px] font-mono px-1 rounded bg-emerald-950/80 text-emerald-400">
                          A
                        </kbd>
                      </button>
                    )}

                    {tab === 'rejected' ? (
                      <button
                        onClick={() => onRestore(selectedJob)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {t('inbox.action.restore')}
                      </button>
                    ) : (
                      <button
                        onClick={() => onRequestReject(selectedJob)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-rose-950/60 text-zinc-300 hover:text-rose-200 border border-zinc-800 hover:border-rose-500/40 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                        {t('inbox.action.reject')}
                        <kbd className="ml-0.5 text-[10px] font-mono px-1 rounded bg-zinc-800 text-zinc-400">
                          X
                        </kbd>
                      </button>
                    )}

                    <button
                      onClick={() => onBlacklist(selectedJob)}
                      title={t('inbox.action.blacklistTitle')}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-rose-300 border border-zinc-800 text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <ShieldBan className="w-3.5 h-3.5" />
                      {t('inbox.action.blacklist')}
                    </button>
                  </div>

                  {/* Auto-Apply quick control: Auto-Submit toggle */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                    <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-zinc-900 border border-zinc-800 cursor-pointer select-none hover:border-zinc-700">
                      <input
                        type="checkbox"
                        checked={autoSubmit}
                        onChange={(e) => setAutoSubmit(e.target.checked)}
                        className="accent-violet-500 rounded"
                      />
                      <span>Auto-Submit</span>
                    </label>
                  </div>

                  {/* Detail sub-tabs */}
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
                    <button
                      onClick={() => setDetailTab('ai')}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition',
                        detailTab === 'ai'
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-400 hover:text-zinc-200'
                      )}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                      {t('inbox.detailTab.ai')}
                    </button>
                    <button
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
                </div>
              </div>

              {/* Scrollable Detail Content */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {detailTab === 'ai' ? (
                  <>
                    {/* AI Summary */}
                    {fitSummary && (
                      <div className="p-4 rounded-xl bg-indigo-950/25 border border-indigo-500/25 space-y-1.5">
                        <div className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          {t('inbox.aiFitTitle')}
                        </div>
                        <p className="text-xs text-zinc-200 leading-relaxed">
                          {fitSummary}
                        </p>
                      </div>
                    )}

                    {/* Remote & Location Policy */}
                    {(enrichment.remote_policy_detail ||
                      (enrichment.location_restrictions &&
                        enrichment.location_restrictions.length > 0)) && (
                      <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 space-y-1.5 text-xs">
                        {enrichment.remote_policy_detail && (
                          <div className="text-zinc-300">
                            <span className="text-zinc-500">{t('inbox.remoteLabel')}</span>
                            {enrichment.remote_policy_detail}
                          </div>
                        )}
                        {enrichment.location_restrictions &&
                          enrichment.location_restrictions.length > 0 && (
                            <div className="text-amber-300/90">
                              <span className="text-zinc-500">{t('inbox.locationRestrictionsLabel')}</span>
                              {enrichment.location_restrictions.join(', ')}
                            </div>
                          )}
                      </div>
                    )}

                    {/* Skills Matrix Match */}
                    {(matchedSkills.length > 0 || missingSkills.length > 0) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800/80 space-y-2.5">
                          <div className="text-xs font-medium text-emerald-400">
                            {t('inbox.matchedSkills', { count: matchedSkills.length })}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {matchedSkills.length > 0 ? (
                              matchedSkills.map((s) => (
                                <span
                                  key={s}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/25"
                                >
                                  <Check className="w-3 h-3" /> {s}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-zinc-500">—</span>
                            )}
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800/80 space-y-2.5">
                          <div className="text-xs font-medium text-amber-400">
                            {t('inbox.missingSkills', { count: missingSkills.length })}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {missingSkills.length > 0 ? (
                              missingSkills.map((s) => (
                                <span
                                  key={s}
                                  className="px-2 py-0.5 rounded-md text-[11px] bg-amber-500/10 text-amber-300 border border-amber-500/25"
                                >
                                  {s}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-zinc-500">{t('inbox.noGaps')}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Responsibilities & Requirements */}
                    {((enrichment.responsibilities?.length || 0) > 0 ||
                      (enrichment.requirements?.length || 0) > 0) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {enrichment.responsibilities &&
                          enrichment.responsibilities.length > 0 && (
                            <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/70 space-y-2">
                              <h3 className="text-xs font-semibold text-zinc-200">
                                {t('inbox.responsibilities')}
                              </h3>
                              <ul className="space-y-1.5 text-xs text-zinc-400 list-disc pl-4 leading-relaxed">
                                {enrichment.responsibilities.map((r, idx) => (
                                  <li key={idx}>{r}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                        {enrichment.requirements && enrichment.requirements.length > 0 && (
                          <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/70 space-y-2">
                            <h3 className="text-xs font-semibold text-zinc-200">
                              {t('inbox.requirements')}
                            </h3>
                            <ul className="space-y-1.5 text-xs text-zinc-400 list-disc pl-4 leading-relaxed">
                              {enrichment.requirements.map((r, idx) => (
                                <li key={idx}>{r}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Score breakdown */}
                    {breakdown.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-zinc-900/30 border border-zinc-800/60 space-y-1.5">
                        <div className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                          {t('inbox.scoreBreakdown')}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {breakdown.map((b, i) => (
                            <span
                              key={i}
                              className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800"
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {!fitSummary &&
                      matchedSkills.length === 0 &&
                      breakdown.length === 0 && (
                        <div className="p-8 rounded-xl border border-dashed border-zinc-800 text-center text-xs text-zinc-500">
                          {t('inbox.notEnriched')}
                        </div>
                      )}
                  </>
                ) : (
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
                )}
              </div>

              {/* Subtle Keyboard Shortcut Bar */}
              <div className="h-8 px-6 border-t border-zinc-800/60 bg-zinc-950 flex items-center justify-between text-[11px] text-zinc-500 shrink-0">
                <div className="flex items-center gap-4">
                  <span>
                    <kbd className="font-mono px-1 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                      J
                    </kbd>{' '}
                    /{' '}
                    <kbd className="font-mono px-1 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                      K
                    </kbd>{' '}
                    {t('inbox.shortcut.nav')}
                  </span>
                  <span>
                    <kbd className="font-mono px-1 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                      O
                    </kbd>{' '}
                    {t('inbox.shortcut.open')}
                  </span>
                  <span>
                    <kbd className="font-mono px-1 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                      A
                    </kbd>{' '}
                    {t('inbox.shortcut.applied')}
                  </span>
                  <span>
                    <kbd className="font-mono px-1 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                      X
                    </kbd>{' '}
                    {t('inbox.shortcut.hide')}
                  </span>
                </div>
                <span className="font-mono">
                  {selectedIndex + 1} / {filteredJobs.length}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
