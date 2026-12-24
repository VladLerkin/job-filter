import { useCallback, useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, X } from 'lucide-react'
import { api } from '@/api/client'
import type { JobItem, JobTab } from '@/api/types'
import { AgySetupModal } from '@/layout/AgySetupModal'
import { Sidebar, type NavSection } from '@/layout/Sidebar'
import { LogConsole } from '@/layout/LogConsole'
import { JobsInbox } from '@/features/inbox/JobsInbox'
import { RejectModal } from '@/features/inbox/RejectModal'
import { InterviewsView } from '@/features/applications/InterviewsView'
import { AppliedView } from '@/features/applications/AppliedView'
import { AnalyticsView } from '@/features/analytics/AnalyticsView'
import { ProfileView } from '@/features/profile/ProfileView'
import { ResumeCabinetView } from '@/features/resume/ResumeCabinetView'
import { SkillsView } from '@/features/skills/SkillsView'
import { BlacklistView } from '@/features/blacklist/BlacklistView'
import { SearchPipelineView } from '@/features/pipeline/SearchPipelineView'
import { extractDomain } from '@/lib/utils'
import { useI18n } from '@/i18n'

export function App() {
  const { lang, t } = useI18n()
  const qc = useQueryClient()
  const [nav, setNav] = useState<NavSection>('inbox')
  const [inboxTab, setInboxTab] = useState<JobTab>('top')
  const [logsOpen, setLogsOpen] = useState(false)
  const [logs, setLogs] = useState<string[]>([])
  const [rejectTarget, setRejectTarget] = useState<JobItem | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [agyModalOpen, setAgyModalOpen] = useState(false)
  const [agyBannerDismissed, setAgyBannerDismissed] = useState(false)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(t)
  }, [toast])

  // Poll pipeline status
  const pipelineQuery = useQuery({
    queryKey: ['pipeline-status', lang],
    queryFn: () => api.getPipelineStatus(0, lang),
    refetchInterval: (query) => (query.state.data?.running ? 2000 : 10000),
  })

  const pipelineRunning = Boolean(pipelineQuery.data?.running)

  const activeJobTab: JobTab =
    nav === 'applied' || nav === 'interviews' ? 'applied' : inboxTab

  const jobsQuery = useQuery({
    queryKey: ['jobs', activeJobTab],
    queryFn: () => api.listJobs(activeJobTab),
    refetchInterval: pipelineRunning ? 5_000 : 30_000,
  })

  // Check Antigravity CLI (`agy`) availability
  const llmStatusQuery = useQuery({
    queryKey: ['llm-status'],
    queryFn: () => api.getLlmStatus(),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })

  const handleRecheckAgy = useCallback(async () => {
    const res = await llmStatusQuery.refetch()
    if (res.data?.installed) {
      setAgyModalOpen(false)
      showToast(t('app.toast.agyFound', { path: res.data.path || 'OK' }))
    } else {
      showToast(t('app.toast.agyNotFound'))
    }
  }, [llmStatusQuery, showToast, t])

  useEffect(() => {
    if (pipelineQuery.data?.logs && pipelineQuery.data.logs.length > 0) {
      setLogs(pipelineQuery.data.logs)
    }
  }, [pipelineQuery.data?.logs])

  // Refresh jobs & analytics when pipeline finishes
  const [wasRunning, setWasRunning] = useState(false)
  useEffect(() => {
    if (wasRunning && !pipelineRunning) {
      qc.invalidateQueries({ queryKey: ['jobs'] })
      qc.invalidateQueries({ queryKey: ['analytics'] })
      showToast(t('app.toast.pipelineDone'))
    }
    setWasRunning(pipelineRunning)
  }, [pipelineRunning, wasRunning, qc, showToast, t])

  const statusMutation = useMutation({
    mutationFn: ({
      jobId,
      status,
      reason,
    }: {
      jobId: string
      status: 'applied' | 'rejected' | 'saved'
      reason?: string
    }) => api.updateJobStatus(jobId, status, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs'] })
    },
    onError: (e) => {
      showToast(t('common.error', { error: e instanceof Error ? e.message : String(e) }))
    },
  })

  const rescoreMutation = useMutation({
    mutationFn: () => api.rescoreAll(),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['jobs'] })
      showToast(t('app.toast.rescored', { count: res.rescored }))
    },
    onError: (e) => {
      showToast(t('app.toast.rescoreError', { error: e instanceof Error ? e.message : String(e) }))
    },
  })

  const blacklistMutation = useMutation({
    mutationFn: (job: JobItem) =>
      api.addBlacklist({
        domain_or_url: job.ats_domain || extractDomain(job.apply_url) || null,
        company: job.company || null,
        job_id: job.job_id,
        hide_job: true,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs'] })
      qc.invalidateQueries({ queryKey: ['blacklist'] })
      showToast(t('app.toast.blacklisted'))
    },
    onError: (e) => {
      showToast(t('app.toast.blacklistError', { error: e instanceof Error ? e.message : String(e) }))
    },
  })

  const handleMarkApplied = useCallback(
    (job: JobItem) => {
      statusMutation.mutate({ jobId: job.job_id, status: 'applied' })
      showToast(t('app.toast.markedApplied', { name: job.company || job.title }))
    },
    [statusMutation, showToast, t]
  )

  const handleConfirmReject = useCallback(
    (jobId: string, reason: string) => {
      statusMutation.mutate({ jobId, status: 'rejected', reason })
      setRejectTarget(null)
      showToast(t('app.toast.jobHidden'))
    },
    [statusMutation, showToast, t]
  )

  const handleRestore = useCallback(
    (job: JobItem) => {
      statusMutation.mutate({ jobId: job.job_id, status: 'saved' })
      showToast(t('app.toast.jobRestored'))
    },
    [statusMutation, showToast, t]
  )

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-zinc-950 text-zinc-100">
      <Sidebar
        active={nav}
        onSelect={setNav}
        stats={jobsQuery.data?.stats}
        pipelineRunning={pipelineRunning}
        onOpenPipeline={() => setNav('search')}
        onToggleLogs={() => setLogsOpen((v) => !v)}
        logsOpen={logsOpen}
        onRescore={() => rescoreMutation.mutate()}
        rescoring={rescoreMutation.isPending}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {llmStatusQuery.data && !llmStatusQuery.data.installed && !agyBannerDismissed && (
          <div className="shrink-0 px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/30 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-200 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">
                {t('app.banner.agyMissingPrefix')}{' '}
                <code className="px-1 py-0.5 rounded bg-amber-500/15 text-amber-100">agy</code>.{' '}
                {t('app.banner.agyMissingSuffix')}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAgyModalOpen(true)}
                className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 border border-amber-500/40 font-medium transition cursor-pointer"
              >
                {t('app.banner.whatToDo')}
              </button>
              <button
                type="button"
                onClick={() => setAgyBannerDismissed(true)}
                title={t('app.banner.dismissSession')}
                className="p-1 rounded text-amber-300/70 hover:text-amber-100 hover:bg-amber-500/15 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {nav === 'inbox' && (
          <JobsInbox
            tab={inboxTab}
            onTabChange={setInboxTab}
            jobs={jobsQuery.data?.jobs || []}
            stats={jobsQuery.data?.stats}
            loading={jobsQuery.isLoading}
            onMarkApplied={handleMarkApplied}
            onRequestReject={(job) => setRejectTarget(job)}
            onRestore={handleRestore}
            onBlacklist={(job) => blacklistMutation.mutate(job)}
            onRefresh={() => qc.invalidateQueries({ queryKey: ['jobs'] })}
            onToast={showToast}
            modalOpen={Boolean(rejectTarget)}
          />
        )}

        {nav === 'search' && (
          <SearchPipelineView
            running={pipelineRunning}
            logs={logs}
            onClearLogs={() => setLogs([])}
            providerChecks={pipelineQuery.data?.provider_checks}
            onStarted={() => pipelineQuery.refetch()}
            onToast={showToast}
          />
        )}

        {nav === 'interviews' && (
          <InterviewsView
            jobs={jobsQuery.data?.jobs || []}
            loading={jobsQuery.isLoading}
            onRefresh={() => qc.invalidateQueries({ queryKey: ['jobs'] })}
            onToast={showToast}
          />
        )}

        {nav === 'applied' && (
          <AppliedView
            jobs={jobsQuery.data?.jobs || []}
            loading={jobsQuery.isLoading}
            onRefresh={() => qc.invalidateQueries({ queryKey: ['jobs'] })}
            onToast={showToast}
          />
        )}

        {nav === 'analytics' && <AnalyticsView />}

        {nav === 'resume' && <ResumeCabinetView onToast={showToast} />}

        {nav === 'profile' && <ProfileView onToast={showToast} />}

        {nav === 'skills' && (
          <SkillsView
            onRescore={() => rescoreMutation.mutate()}
            rescoring={rescoreMutation.isPending}
            onToast={showToast}
          />
        )}

        {nav === 'blacklist' && <BlacklistView onToast={showToast} />}

        {nav !== 'search' && (
          <LogConsole
            open={logsOpen}
            running={pipelineRunning}
            logs={logs}
            onClear={() => setLogs([])}
            onClose={() => setLogsOpen(false)}
          />
        )}
      </div>

      <RejectModal
        job={rejectTarget}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleConfirmReject}
      />

      <AgySetupModal
        open={agyModalOpen}
        status={llmStatusQuery.data}
        checking={llmStatusQuery.isFetching}
        onCheckAgain={handleRecheckAgy}
        onClose={() => setAgyModalOpen(false)}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-medium text-zinc-100 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  )
}
