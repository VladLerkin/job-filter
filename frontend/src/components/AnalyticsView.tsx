import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { RefreshCw } from 'lucide-react'
import { api } from '@/api/client'
import { cn } from '@/lib/utils'
import { useI18n, type TranslationKey } from '@/i18n'

const PERIODS: { days: number; labelKey: TranslationKey }[] = [
  { days: 7, labelKey: 'analytics.period.7' },
  { days: 30, labelKey: 'analytics.period.30' },
  { days: 90, labelKey: 'analytics.period.90' },
  { days: 0, labelKey: 'analytics.period.0' },
]

const FUNNEL_LABEL_KEYS: Record<string, TranslationKey> = {
  processed: 'analytics.funnel.processed',
  matched: 'analytics.funnel.matched',
  applied: 'analytics.funnel.applied',
  any_response: 'analytics.funnel.any_response',
  confirmed_plus: 'analytics.funnel.confirmed_plus',
  interview_plus: 'analytics.funnel.interview_plus',
  offer: 'analytics.funnel.offer',
}

const DONUT_COLORS = [
  '#6366f1',
  '#38bdf8',
  '#10b981',
  '#f59e0b',
  '#71717a',
  '#f43f5e',
]

export function AnalyticsView() {
  const { t } = useI18n()
  const [days, setDays] = useState(0)
  const [timelineMode, setTimelineMode] = useState<'applied' | 'processed'>('applied')
  const [reasonTab, setReasonTab] = useState<'company' | 'auto' | 'user'>('company')
  const [skillsMode, setSkillsMode] = useState<'llm' | 'scorer'>('llm')
  const [showAllSkills, setShowAllSkills] = useState(false)

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['analytics', days],
    queryFn: () => api.getAnalytics(days),
  })

  const donutData = useMemo(() => {
    if (!data) return []
    const s = data.summary
    return [
      { name: t('analytics.donut.waiting'), value: s.applied_waiting },
      { name: t('analytics.donut.confirmed'), value: s.applied_confirmed },
      { name: t('analytics.donut.interview'), value: s.applied_interview },
      { name: t('analytics.donut.offer'), value: s.applied_offer },
      { name: t('analytics.donut.noResponse'), value: s.applied_no_response },
      { name: t('analytics.donut.rejected'), value: s.applied_rejected },
    ].filter((d) => d.value > 0)
  }, [data, t])

  const kpis = useMemo(() => {
    if (!data) return []
    const { summary: s, rates: r } = data
    return [
      { label: t('analytics.kpi.processed'), value: s.total_processed, sub: t('analytics.kpi.processedSub') },
      {
        label: t('analytics.kpi.matched'),
        value: s.matched_actionable,
        sub: t('analytics.kpi.matchedSub', { rate: r.match_rate }),
        accent: 'text-emerald-400',
      },
      {
        label: t('analytics.kpi.applied'),
        value: s.applied_total,
        sub: t('analytics.kpi.appliedSub', { rate: r.apply_rate }),
        accent: 'text-indigo-400',
      },
      {
        label: t('analytics.kpi.responses'),
        value: s.applied_with_response,
        sub: t('analytics.kpi.responsesSub', { rate: r.response_rate }),
        accent: 'text-sky-400',
      },
      {
        label: t('analytics.kpi.interviews'),
        value: s.applied_interview,
        sub: t('analytics.kpi.interviewsSub', { rate: r.interview_rate }),
        accent: 'text-violet-400',
      },
      {
        label: t('analytics.kpi.offers'),
        value: s.applied_offer,
        sub: t('analytics.kpi.offersSub', { rate: r.offer_rate }),
        accent: 'text-amber-400',
      },
    ]
  }, [data, t])

  const reasonsList = useMemo(() => {
    if (!data) return []
    if (reasonTab === 'company') return data.company_reject_reasons || []
    if (reasonTab === 'auto') return data.auto_reject_reasons || []
    return data.user_reject_reasons || []
  }, [data, reasonTab])

  const skillsBucket = useMemo(() => {
    const sa = data?.skills_analytics
    if (!sa) return { jobs_count: 0, missing: [], matched: [] }
    return skillsMode === 'llm' ? sa.llm : sa.scorer
  }, [data, skillsMode])

  const skillDisplayLimit = showAllSkills ? 20 : 10
  const missingSkillsList = skillsBucket.missing.slice(0, skillDisplayLimit)
  const matchedSkillsList = skillsBucket.matched.slice(0, skillDisplayLimit)
  const hasMoreSkills =
    skillsBucket.missing.length > 10 || skillsBucket.matched.length > 10
  const maxSkillsTotal = Math.max(
    skillsBucket.missing.length,
    skillsBucket.matched.length
  )

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950 p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-zinc-100">
            {t('analytics.title')}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {t('analytics.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                onClick={() => setDays(p.days)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition',
                  days === p.days
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                )}
              >
                {t(p.labelKey)}
              </button>
            ))}
          </div>
          <button
            onClick={() => refetch()}
            className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 border border-zinc-800 cursor-pointer"
            title={t('analytics.refresh')}
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isFetching && 'animate-spin')} />
          </button>
        </div>
      </div>

      {isLoading || !data ? (
        <div className="p-12 text-center text-xs text-zinc-500">{t('analytics.loading')}</div>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {kpis.map((k) => (
              <div
                key={k.label}
                className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800/80 space-y-1"
              >
                <div className="text-[11px] text-zinc-500">{k.label}</div>
                <div className={cn('text-2xl font-semibold font-mono', k.accent || 'text-zinc-100')}>
                  {k.value}
                </div>
                <div className="text-[11px] text-zinc-500">{k.sub}</div>
              </div>
            ))}
          </div>

          {/* Funnel + Donut */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-3.5">
              <h2 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
                {t('analytics.funnel.title')}
              </h2>
              <div className="space-y-2.5">
                {data.funnel.map((step, idx) => {
                  const maxVal = Math.max(1, data.funnel[0]?.count || 1)
                  const widthPct = Math.max(3, Math.round((step.count / maxVal) * 100))
                  const pctText =
                    typeof step.pct_of_applied === 'number'
                      ? t('analytics.funnel.pctOfApplied', { pct: step.pct_of_applied })
                      : `${step.pct_of_processed ?? 0}%`
                  return (
                    <div key={step.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">
                          {FUNNEL_LABEL_KEYS[step.key] ? t(FUNNEL_LABEL_KEYS[step.key]) : step.key}
                        </span>
                        <span className="font-mono text-zinc-400">
                          <strong className="text-zinc-100">{step.count}</strong>{' '}
                          <span className="text-[11px] text-zinc-500">({pctText})</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${widthPct}%`,
                            backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="lg:col-span-5 p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 flex flex-col">
              <h2 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider mb-3">
                {t('analytics.donut.title')}
              </h2>
              {donutData.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-zinc-500">
                  {t('analytics.donut.empty')}
                </div>
              ) : (
                <div className="flex-1 flex flex-col sm:flex-row items-center gap-4">
                  <div className="w-44 h-44 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={48}
                          outerRadius={72}
                          paddingAngle={3}
                        >
                          {donutData.map((_, i) => (
                            <Cell
                              key={i}
                              fill={DONUT_COLORS[i % DONUT_COLORS.length]}
                              stroke="transparent"
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#18181b',
                            borderColor: '#27272a',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 space-y-2 w-full">
                    {donutData.map((d, i) => (
                      <div
                        key={d.name}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="flex items-center gap-2 text-zinc-300">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }}
                          />
                          {d.name}
                        </span>
                        <span className="font-mono text-zinc-100">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Daily Activity AreaChart */}
          <div className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
                {t('analytics.timeline.title')}
              </h2>
              <div className="inline-flex p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs">
                <button
                  onClick={() => setTimelineMode('applied')}
                  className={cn(
                    'px-2.5 py-1 rounded-md cursor-pointer transition',
                    timelineMode === 'applied'
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {t('analytics.timeline.appliedMode')}
                </button>
                <button
                  onClick={() => setTimelineMode('processed')}
                  className={cn(
                    'px-2.5 py-1 rounded-md cursor-pointer transition',
                    timelineMode === 'processed'
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {t('analytics.timeline.processedMode')}
                </button>
              </div>
            </div>

            {data.timeline.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs text-zinc-500">
                {t('analytics.timeline.empty')}
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.timeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: '#71717a', fontSize: 11 }}
                      tickFormatter={(v: string) => v.slice(5)}
                    />
                    <YAxis tick={{ fill: '#71717a', fontSize: 11 }} width={32} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#18181b',
                        borderColor: '#27272a',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    {timelineMode === 'applied' ? (
                      <>
                        <Area
                          type="monotone"
                          dataKey="applied"
                          name={t('analytics.timeline.series.applied')}
                          stroke="#6366f1"
                          fill="#6366f1"
                          fillOpacity={0.2}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="interview"
                          name={t('analytics.timeline.series.interview')}
                          stroke="#10b981"
                          fill="#10b981"
                          fillOpacity={0.2}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="rejected_by_company"
                          name={t('analytics.timeline.series.rejected')}
                          stroke="#f43f5e"
                          fill="#f43f5e"
                          fillOpacity={0.12}
                          strokeWidth={1.5}
                        />
                      </>
                    ) : (
                      <>
                        <Area
                          type="monotone"
                          dataKey="processed"
                          name={t('analytics.timeline.series.processed')}
                          stroke="#38bdf8"
                          fill="#38bdf8"
                          fillOpacity={0.15}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="matched"
                          name={t('analytics.timeline.series.matched')}
                          stroke="#10b981"
                          fill="#10b981"
                          fillOpacity={0.2}
                          strokeWidth={2}
                        />
                      </>
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Sources + Reject Reasons */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-3">
              <h2 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
                {t('analytics.sources.title')}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 text-[11px] text-zinc-500">
                    <tr>
                      <th className="py-2 pr-3">{t('analytics.sources.col.source')}</th>
                      <th className="py-2 px-2 text-right">{t('analytics.sources.col.processed')}</th>
                      <th className="py-2 px-2 text-right">{t('analytics.sources.col.match')}</th>
                      <th className="py-2 px-2 text-right">{t('analytics.sources.col.applied')}</th>
                      <th className="py-2 px-2 text-right">{t('analytics.sources.col.interview')}</th>
                      <th className="py-2 pl-2 text-right">{t('analytics.sources.col.respPct')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-mono">
                    {data.by_source.map((s) => (
                      <tr key={s.site} className="hover:bg-zinc-900/50">
                        <td className="py-2 pr-3 font-sans font-medium text-zinc-200 uppercase">
                          {s.site}
                        </td>
                        <td className="py-2 px-2 text-right text-zinc-400">{s.processed}</td>
                        <td className="py-2 px-2 text-right text-emerald-400">{s.matched}</td>
                        <td className="py-2 px-2 text-right text-indigo-300">{s.applied}</td>
                        <td className="py-2 px-2 text-right text-violet-300">{s.interview}</td>
                        <td className="py-2 pl-2 text-right text-zinc-300">
                          {s.response_rate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
                  {t('analytics.reasons.title')}
                </h2>
                <div className="inline-flex p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px]">
                  <button
                    onClick={() => setReasonTab('company')}
                    className={cn(
                      'px-2 py-0.5 rounded cursor-pointer',
                      reasonTab === 'company' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                    )}
                  >
                    {t('analytics.reasons.tab.company')}
                  </button>
                  <button
                    onClick={() => setReasonTab('auto')}
                    className={cn(
                      'px-2 py-0.5 rounded cursor-pointer',
                      reasonTab === 'auto' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                    )}
                  >
                    {t('analytics.reasons.tab.auto')}
                  </button>
                  <button
                    onClick={() => setReasonTab('user')}
                    className={cn(
                      'px-2 py-0.5 rounded cursor-pointer',
                      reasonTab === 'user' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                    )}
                  >
                    {t('analytics.reasons.tab.user')}
                  </button>
                </div>
              </div>

              {reasonsList.length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-500">{t('analytics.reasons.empty')}</div>
              ) : (
                <div className="space-y-2">
                  {reasonsList.map((r) => (
                    <div key={r.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300 truncate pr-2">{r.category}</span>
                        <span className="font-mono text-zinc-400 shrink-0">
                          {r.count} ({r.pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-rose-500/70"
                          style={{ width: `${Math.max(4, Math.min(100, r.pct))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Skills Analytics: Missing & Matched */}
          <div className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
                  {t('analytics.skills.title')}
                </h2>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  {t('analytics.skills.subtitle', { count: skillsBucket.jobs_count })}
                </p>
              </div>
              <div className="inline-flex p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs">
                <button
                  onClick={() => setSkillsMode('llm')}
                  className={cn(
                    'px-2.5 py-1 rounded-md cursor-pointer transition',
                    skillsMode === 'llm'
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {t('analytics.skills.mode.llm')}
                </button>
                <button
                  onClick={() => setSkillsMode('scorer')}
                  className={cn(
                    'px-2.5 py-1 rounded-md cursor-pointer transition',
                    skillsMode === 'scorer'
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {t('analytics.skills.mode.scorer')}
                </button>
              </div>
            </div>

            {skillsBucket.missing.length === 0 && skillsBucket.matched.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500">
                {t('analytics.skills.empty')}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Missing Skills */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-rose-400/90">
                      <span>{t('analytics.skills.missingTitle')}</span>
                      <span className="font-mono text-zinc-500">{skillsBucket.missing.length}</span>
                    </div>
                    {missingSkillsList.length === 0 ? (
                      <div className="py-4 text-xs text-zinc-500">{t('analytics.reasons.empty')}</div>
                    ) : (
                      <div className="space-y-2">
                        {missingSkillsList.map((item) => {
                          const maxCnt = Math.max(1, missingSkillsList[0]?.count || 1)
                          const barWidth = Math.max(4, Math.round((item.count / maxCnt) * 100))
                          return (
                            <div key={item.skill} className="space-y-1">
                              <div className="flex items-center justify-between text-xs gap-2">
                                <span className="text-zinc-200 truncate">{item.skill}</span>
                                <span className="font-mono text-zinc-400 shrink-0">
                                  <strong className="text-rose-300">{item.count}</strong>{' '}
                                  <span className="text-[11px] text-zinc-500">({item.pct}%)</span>
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-rose-500/75 transition-all"
                                  style={{ width: `${barWidth}%` }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {/* Matched Skills */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-emerald-400/90">
                      <span>{t('analytics.skills.matchedTitle')}</span>
                      <span className="font-mono text-zinc-500">{skillsBucket.matched.length}</span>
                    </div>
                    {matchedSkillsList.length === 0 ? (
                      <div className="py-4 text-xs text-zinc-500">{t('analytics.reasons.empty')}</div>
                    ) : (
                      <div className="space-y-2">
                        {matchedSkillsList.map((item) => {
                          const maxCnt = Math.max(1, matchedSkillsList[0]?.count || 1)
                          const barWidth = Math.max(4, Math.round((item.count / maxCnt) * 100))
                          return (
                            <div key={item.skill} className="space-y-1">
                              <div className="flex items-center justify-between text-xs gap-2">
                                <span className="text-zinc-200 truncate">{item.skill}</span>
                                <span className="font-mono text-zinc-400 shrink-0">
                                  <strong className="text-emerald-300">{item.count}</strong>{' '}
                                  <span className="text-[11px] text-zinc-500">({item.pct}%)</span>
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-emerald-500/75 transition-all"
                                  style={{ width: `${barWidth}%` }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {hasMoreSkills && (
                  <div className="pt-1 flex justify-center">
                    <button
                      onClick={() => setShowAllSkills((v) => !v)}
                      className="px-3 py-1 rounded-md text-xs text-zinc-400 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 cursor-pointer transition"
                    >
                      {showAllSkills
                        ? t('analytics.skills.showLess')
                        : t('analytics.skills.showAll', { count: maxSkillsTotal })}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
