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

const PERIODS = [
  { days: 7, label: '7д' },
  { days: 30, label: '30д' },
  { days: 90, label: '90д' },
  { days: 0, label: 'Всё время' },
]

const FUNNEL_LABELS: Record<string, string> = {
  processed: 'Обработано вакансий',
  matched: 'Подошли (Actionable)',
  applied: 'Отправлено откликов',
  any_response: 'Получен ответ (любой)',
  confirmed_plus: 'Подтверждено+',
  interview_plus: 'Интервью / Оффер',
  offer: 'Оффер',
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
  const [days, setDays] = useState(0)
  const [timelineMode, setTimelineMode] = useState<'applied' | 'processed'>('applied')
  const [reasonTab, setReasonTab] = useState<'company' | 'auto' | 'user'>('company')

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['analytics', days],
    queryFn: () => api.getAnalytics(days),
  })

  const donutData = useMemo(() => {
    if (!data) return []
    const s = data.summary
    return [
      { name: 'Ждём ответа', value: s.applied_waiting },
      { name: 'Подтверждено', value: s.applied_confirmed },
      { name: 'Интервью', value: s.applied_interview },
      { name: 'Оффер', value: s.applied_offer },
      { name: 'Нет ответа', value: s.applied_no_response },
      { name: 'Отказ', value: s.applied_rejected },
    ].filter((d) => d.value > 0)
  }, [data])

  const kpis = useMemo(() => {
    if (!data) return []
    const { summary: s, rates: r } = data
    return [
      { label: 'Обработано', value: s.total_processed, sub: 'вакансий' },
      {
        label: 'Подошли (Match)',
        value: s.matched_actionable,
        sub: `${r.match_rate}% от обработ.`,
        accent: 'text-emerald-400',
      },
      {
        label: 'Откликов',
        value: s.applied_total,
        sub: `${r.apply_rate}% конверсия`,
        accent: 'text-indigo-400',
      },
      {
        label: 'Ответов',
        value: s.applied_with_response,
        sub: `${r.response_rate}% response rate`,
        accent: 'text-sky-400',
      },
      {
        label: 'Интервью',
        value: s.applied_interview,
        sub: `${r.interview_rate}% от откликов`,
        accent: 'text-violet-400',
      },
      {
        label: 'Офферы',
        value: s.applied_offer,
        sub: `${r.offer_rate}% offer rate`,
        accent: 'text-amber-400',
      },
    ]
  }, [data])

  const reasonsList = useMemo(() => {
    if (!data) return []
    if (reasonTab === 'company') return data.company_reject_reasons || []
    if (reasonTab === 'auto') return data.auto_reject_reasons || []
    return data.user_reject_reasons || []
  }, [data, reasonTab])

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950 p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-zinc-100">
            Аналитика и воронка поиска
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Конверсия по источникам, динамика откликов и причины отказов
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
                {p.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => refetch()}
            className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 border border-zinc-800 cursor-pointer"
            title="Обновить"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isFetching && 'animate-spin')} />
          </button>
        </div>
      </div>

      {isLoading || !data ? (
        <div className="p-12 text-center text-xs text-zinc-500">Загрузка аналитики...</div>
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
                Воронка конверсии
              </h2>
              <div className="space-y-2.5">
                {data.funnel.map((step, idx) => {
                  const maxVal = Math.max(1, data.funnel[0]?.count || 1)
                  const widthPct = Math.max(3, Math.round((step.count / maxVal) * 100))
                  const pctText =
                    typeof step.pct_of_applied === 'number'
                      ? `${step.pct_of_applied}% от откликов`
                      : `${step.pct_of_processed ?? 0}%`
                  return (
                    <div key={step.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">
                          {FUNNEL_LABELS[step.key] || step.key}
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
                Статусы откликов
              </h2>
              {donutData.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-zinc-500">
                  Пока нет откликов за выбранный период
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
                Динамика по дням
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
                  Отклики и ответы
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
                  Обработано и Match
                </button>
              </div>
            </div>

            {data.timeline.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs text-zinc-500">
                Нет данных за выбранный период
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
                          name="Отклики"
                          stroke="#6366f1"
                          fill="#6366f1"
                          fillOpacity={0.2}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="interview"
                          name="Интервью"
                          stroke="#10b981"
                          fill="#10b981"
                          fillOpacity={0.2}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="rejected_by_company"
                          name="Отказы"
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
                          name="Обработано"
                          stroke="#38bdf8"
                          fill="#38bdf8"
                          fillOpacity={0.15}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="matched"
                          name="Matched"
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
                Эффективность по источникам
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 text-[11px] text-zinc-500">
                    <tr>
                      <th className="py-2 pr-3">Источник</th>
                      <th className="py-2 px-2 text-right">Обраб.</th>
                      <th className="py-2 px-2 text-right">Match</th>
                      <th className="py-2 px-2 text-right">Applied</th>
                      <th className="py-2 px-2 text-right">Интервью</th>
                      <th className="py-2 pl-2 text-right">Resp %</th>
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
                  Причины отказов и отсева
                </h2>
                <div className="inline-flex p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px]">
                  <button
                    onClick={() => setReasonTab('company')}
                    className={cn(
                      'px-2 py-0.5 rounded cursor-pointer',
                      reasonTab === 'company' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                    )}
                  >
                    Компании
                  </button>
                  <button
                    onClick={() => setReasonTab('auto')}
                    className={cn(
                      'px-2 py-0.5 rounded cursor-pointer',
                      reasonTab === 'auto' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                    )}
                  >
                    Авто
                  </button>
                  <button
                    onClick={() => setReasonTab('user')}
                    className={cn(
                      'px-2 py-0.5 rounded cursor-pointer',
                      reasonTab === 'user' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                    )}
                  >
                    Мои
                  </button>
                </div>
              </div>

              {reasonsList.length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-500">Нет записей</div>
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
        </>
      )}
    </div>
  )
}
