import { useMemo, useState } from 'react'
import {
  Calendar,
  Clock,
  Copy,
  ExternalLink,
  Kanban,
  Mail,
  Plus,
  Search,
  Table as TableIcon,
  Wallet,
} from 'lucide-react'
import type { JobItem } from '@/api/types'
import { cn } from '@/lib/utils'
import { ApplicationDrawer } from './ApplicationDrawer'
import { ManualApplicationModal } from './ManualApplicationModal'
import { TrackerSyncModal } from './TrackerSyncModal'

interface AppliedViewProps {
  jobs: JobItem[]
  loading: boolean
  onRefresh: () => void
  onToast: (msg: string) => void
}

const COLUMNS = [
  {
    id: 'waiting',
    title: 'Отправлено',
    stages: ['applied', ''],
    accent: 'border-t-zinc-500',
  },
  {
    id: 'confirmed',
    title: 'Подтверждено',
    stages: ['confirmed'],
    accent: 'border-t-sky-500',
  },
  {
    id: 'interview',
    title: 'Интервью / Тестовое',
    stages: [
      'ai_interview',
      'hr_interview',
      'interview',
      'test_task',
      'tech_interview',
      'final_interview',
    ],
    accent: 'border-t-emerald-500',
  },
  {
    id: 'offer',
    title: 'Оффер',
    stages: ['offer'],
    accent: 'border-t-amber-400',
  },
  {
    id: 'closed',
    title: 'Отказ / Нет ответа',
    stages: ['rejected_by_company', 'no_response'],
    accent: 'border-t-rose-500',
  },
]

const STAGE_LABELS: Record<string, string> = {
  applied: 'Отправлено',
  confirmed: 'Подтверждено',
  ai_interview: 'AI-интервью',
  hr_interview: 'HR-скрининг',
  interview: 'Интервью',
  test_task: 'Тестовое',
  tech_interview: 'Тех-интервью',
  final_interview: 'Финал',
  offer: 'Оффер',
  no_response: 'Нет ответа',
  rejected_by_company: 'Отказ',
}

function isOverdue(dateStr?: string | null): boolean {
  if (!dateStr) return false
  const today = new Date().toISOString().slice(0, 10)
  return dateStr <= today
}

const GENERIC_COMPANIES = new Set([
  '',
  'unknown',
  'hirify employer',
  'confidential',
  'stealth',
  'stealth startup',
  'anonymous',
  'undisclosed',
  'nda',
  'upwork client',
])

function normalizeCompanyGroupKey(company?: string | null): string {
  if (!company) return ''
  let s = company.trim().toLowerCase()
  s = s.replace(/[®™©]/g, '')
  s = s.replace(/\.(io|ai|com|co|org|net|tech|dev|app|me|xyz)\b/g, '')
  s = s.replace(
    /(?:,?\s+(?:inc\.?|incorporated|llc|l\.l\.c\.?|ltd\.?|limited|corp\.?|corporation|gmbh|plc|co\.?|technologies|technology|a\.?g\.?|s\.?a\.?|b\.?v\.?))+$/i,
    ''
  )
  s = s.replace(/[^a-z0-9а-яё]+/gi, ' ').trim()
  return GENERIC_COMPANIES.has(s) ? '' : s
}

export function AppliedView({
  jobs,
  loading,
  onRefresh,
  onToast,
}: AppliedViewProps) {
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban')
  const [search, setSearch] = useState('')
  const [onlyFollowUp, setOnlyFollowUp] = useState(false)
  const [onlyDuplicateCompanies, setOnlyDuplicateCompanies] = useState(false)
  const [editingJob, setEditingJob] = useState<JobItem | null>(null)
  const [manualOpen, setManualOpen] = useState(false)
  const [syncOpen, setSyncOpen] = useState(false)

  const followUpCount = useMemo(
    () => jobs.filter((j) => Boolean(j.follow_up_date)).length,
    [jobs]
  )

  const companyCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const j of jobs) {
      const key = normalizeCompanyGroupKey(j.company)
      if (!key) continue
      map.set(key, (map.get(key) || 0) + 1)
    }
    return map
  }, [jobs])

  const duplicateCompaniesCount = useMemo(() => {
    let count = 0
    for (const cnt of companyCounts.values()) {
      if (cnt > 1) count += 1
    }
    return count
  }, [companyCounts])

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = jobs.filter((j) => {
      if (onlyFollowUp && !j.follow_up_date) return false
      if (onlyDuplicateCompanies) {
        const key = normalizeCompanyGroupKey(j.company)
        if (!key || (companyCounts.get(key) || 0) <= 1) return false
      }
      if (!q) return true
      return (
        (j.title || '').toLowerCase().includes(q) ||
        (j.company || '').toLowerCase().includes(q) ||
        (j.personal_notes || '').toLowerCase().includes(q) ||
        (j.company_reject_reason || '').toLowerCase().includes(q)
      )
    })
    if (onlyDuplicateCompanies) {
      return [...list].sort((a, b) => {
        const ka = normalizeCompanyGroupKey(a.company)
        const kb = normalizeCompanyGroupKey(b.company)
        if (ka !== kb) return ka.localeCompare(kb)
        return (b.applied_at || '').localeCompare(a.applied_at || '')
      })
    }
    return list
  }, [jobs, search, onlyFollowUp, onlyDuplicateCompanies, companyCounts])

  const grouped = useMemo(() => {
    const map: Record<string, JobItem[]> = {}
    for (const col of COLUMNS) map[col.id] = []
    for (const job of filteredJobs) {
      const stage = job.application_stage || 'applied'
      const col = COLUMNS.find((c) => c.stages.includes(stage)) || COLUMNS[0]
      map[col.id].push(job)
    }
    return map
  }, [filteredJobs])

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-zinc-950">
      {/* Toolbar */}
      <div className="px-5 py-3 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <button
              onClick={() => setViewMode('kanban')}
              className={cn(
                'px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition',
                viewMode === 'kanban'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              <Kanban className="w-3.5 h-3.5" /> Канбан
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={cn(
                'px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition',
                viewMode === 'table'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              <TableIcon className="w-3.5 h-3.5" /> Таблица
            </button>
          </div>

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
            Фоллоу-ап
            <span className="font-mono text-[11px]">{followUpCount}</span>
          </button>

          {duplicateCompaniesCount > 0 && (
            <button
              onClick={() => {
                setOnlyDuplicateCompanies((v) => {
                  const next = !v
                  if (next) setViewMode('table')
                  return next
                })
              }}
              title="Показать компании, в которые отправлено более одного отклика"
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition cursor-pointer',
                onlyDuplicateCompanies
                  ? 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-500/50'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
              )}
            >
              <Copy className="w-3.5 h-3.5 text-fuchsia-400" />
              Дубли компаний
              <span className="font-mono text-[11px]">{duplicateCompaniesCount}</span>
            </button>
          )}

          <div className="relative w-56 hidden sm:block">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по откликам..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setManualOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Добавить отклик
          </button>
          <button
            onClick={() => setSyncOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-200 border border-indigo-500/40 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Mail className="w-3.5 h-3.5" />
            Синхр. с почтой
          </button>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="p-8 text-xs text-zinc-500 text-center">Загрузка откликов...</div>
      ) : viewMode === 'kanban' ? (
        <div className="flex-1 overflow-x-auto p-5">
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 min-w-[960px] h-full">
            {COLUMNS.map((col) => {
              const items = grouped[col.id] || []
              return (
                <div
                  key={col.id}
                  className={cn(
                    'flex flex-col rounded-xl bg-zinc-900/40 border border-zinc-800/80 border-t-2 min-h-0',
                    col.accent
                  )}
                >
                  <div className="px-3.5 py-2.5 border-b border-zinc-800/70 flex items-center justify-between shrink-0">
                    <span className="text-xs font-semibold text-zinc-200">{col.title}</span>
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                      {items.length}
                    </span>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                    {items.length === 0 ? (
                      <div className="p-4 text-center text-[11px] text-zinc-600">Пусто</div>
                    ) : (
                      items.map((job) => {
                        const overdue = isOverdue(job.follow_up_date)
                        return (
                          <div
                            key={job.job_id}
                            onClick={() => setEditingJob(job)}
                            className={cn(
                              'p-3 rounded-lg bg-zinc-950/90 border hover:border-indigo-500/60 transition space-y-1.5 cursor-pointer',
                              overdue
                                ? 'border-amber-500/50'
                                : 'border-zinc-800/80'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-semibold text-zinc-100 leading-snug line-clamp-2">
                                {job.title}
                              </span>
                              {job.url && (
                                <a
                                  href={job.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  title="Открыть вакансию"
                                  className="p-1 -mr-1 -mt-0.5 rounded text-zinc-500 hover:text-indigo-400 hover:bg-zinc-900 shrink-0 transition"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[11px] text-zinc-400 truncate">
                                {job.company || 'Unknown'}
                              </span>
                              {(() => {
                                const cKey = normalizeCompanyGroupKey(job.company)
                                const cCnt = cKey ? companyCounts.get(cKey) || 0 : 0
                                if (cCnt <= 1) return null
                                return (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setSearch(job.company || '')
                                    }}
                                    title={`В эту компанию отправлено ${cCnt} отклика(ов) — нажмите, чтобы показать все`}
                                    className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-500/30 hover:bg-fuchsia-500/25 shrink-0 cursor-pointer"
                                  >
                                    ×{cCnt}
                                  </button>
                                )
                              })()}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              {job.application_stage && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-300 border border-zinc-800">
                                  {STAGE_LABELS[job.application_stage] ||
                                    job.application_stage}
                                </span>
                              )}
                              {job.expected_salary && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                  <Wallet className="w-2.5 h-2.5" /> {job.expected_salary}
                                </span>
                              )}
                            </div>
                            {job.company_reject_reason && (
                              <div className="text-[11px] text-zinc-500 line-clamp-2 pt-0.5">
                                {job.company_reject_reason}
                              </div>
                            )}
                            <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-1">
                              {job.applied_at ? (
                                <span className="inline-flex items-center gap-1 font-mono">
                                  <Calendar className="w-2.5 h-2.5" />
                                  {job.applied_at.slice(0, 10)}
                                </span>
                              ) : (
                                <span />
                              )}
                              {job.follow_up_date && (
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 font-mono px-1.5 py-0.5 rounded',
                                    overdue
                                      ? 'bg-amber-500/20 text-amber-300'
                                      : 'text-amber-400'
                                  )}
                                >
                                  <Clock className="w-2.5 h-2.5" />
                                  {job.follow_up_date}
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-5">
          <div className="rounded-xl border border-zinc-800 overflow-hidden bg-zinc-950">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-900/80 border-b border-zinc-800 text-[11px] text-zinc-400 uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">Вакансия / Компания</th>
                  <th className="py-2.5 px-3">Стадия</th>
                  <th className="py-2.5 px-3">Дата</th>
                  <th className="py-2.5 px-3">ЗП</th>
                  <th className="py-2.5 px-3">Follow-up</th>
                  <th className="py-2.5 px-3">Заметки / Фидбек</th>
                  <th className="py-2.5 px-3 text-right">Ссылка</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {filteredJobs.map((job) => (
                  <tr
                    key={job.job_id}
                    onClick={() => setEditingJob(job)}
                    className="hover:bg-zinc-900/60 cursor-pointer transition"
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-zinc-100">{job.title}</div>
                      <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                        <span>{job.company || 'Unknown'}</span>
                        {(() => {
                          const cKey = normalizeCompanyGroupKey(job.company)
                          const cCnt = cKey ? companyCounts.get(cKey) || 0 : 0
                          if (cCnt <= 1) return null
                          return (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setSearch(job.company || '')
                              }}
                              title={`В эту компанию отправлено ${cCnt} отклика(ов) — нажмите, чтобы отфильтровать`}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-500/30 hover:bg-fuchsia-500/25 cursor-pointer"
                            >
                              ×{cCnt}
                            </button>
                          )
                        })()}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 text-zinc-200 border border-zinc-800">
                        {STAGE_LABELS[job.application_stage || 'applied'] ||
                          job.application_stage}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-400">
                      {job.applied_at ? job.applied_at.slice(0, 10) : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-emerald-400">
                      {job.expected_salary || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-amber-400">
                      {job.follow_up_date || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-zinc-400 max-w-xs truncate">
                      {job.company_reject_reason || job.personal_notes || '—'}
                    </td>
                    <td
                      className="py-2.5 px-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        {job.url && (
                          <a
                            href={job.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Открыть вакансию"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-indigo-300 border border-zinc-800 text-[11px]"
                          >
                            Вакансия <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {job.apply_url && job.apply_url !== job.url && (
                          <a
                            href={job.apply_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Открыть ATS форму"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-[11px]"
                          >
                            ATS <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Drawers & Modals */}
      <ApplicationDrawer
        job={editingJob}
        onClose={() => setEditingJob(null)}
        onSaved={onRefresh}
        onToast={onToast}
      />

      <ManualApplicationModal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        onCreated={onRefresh}
        onToast={onToast}
      />

      <TrackerSyncModal
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        onSynced={onRefresh}
        onToast={onToast}
      />
    </div>
  )
}
