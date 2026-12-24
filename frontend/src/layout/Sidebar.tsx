import {
  BarChart3,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  FileText,
  Globe,
  Heart,
  RefreshCw,
  ShieldBan,
  Sliders,
  Sparkles,
  Terminal,
  User,
} from 'lucide-react'
import type { JobsStats } from '@/api/types'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'

export type NavSection =
  | 'inbox'
  | 'interviews'
  | 'applied'
  | 'analytics'
  | 'search'
  | 'resume'
  | 'skills'
  | 'profile'
  | 'blacklist'

interface SidebarProps {
  active: NavSection
  onSelect: (section: NavSection) => void
  stats?: JobsStats
  pipelineRunning: boolean
  onOpenPipeline: () => void
  onToggleLogs: () => void
  logsOpen: boolean
  onRescore: () => void
  rescoring: boolean
}

export function Sidebar({
  active,
  onSelect,
  stats,
  pipelineRunning,
  onOpenPipeline,
  onToggleLogs,
  logsOpen,
  onRescore,
  rescoring,
}: SidebarProps) {
  const { lang, setLang, t } = useI18n()

  const workItems: {
    id: NavSection
    label: string
    icon: typeof Briefcase
    badge?: number
    accent?: string
  }[] = [
    {
      id: 'inbox',
      label: t('sidebar.nav.inbox'),
      icon: Briefcase,
      badge: stats?.top_match,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/25',
    },
    {
      id: 'interviews',
      label: t('sidebar.nav.interviews'),
      icon: CalendarClock,
      badge: (stats?.applied_interview || 0) + (stats?.applied_offer || 0),
      accent: 'text-violet-300 bg-violet-500/15 border-violet-500/30',
    },
    {
      id: 'applied',
      label: t('sidebar.nav.applied'),
      icon: CheckCircle2,
      badge: stats?.applied,
      accent: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/25',
    },
    {
      id: 'analytics',
      label: t('sidebar.nav.analytics'),
      icon: BarChart3,
    },
  ]

  const settingsItems: {
    id: NavSection
    label: string
    icon: typeof User
    badge?: number
  }[] = [
    { id: 'resume', label: t('sidebar.nav.resume'), icon: FileText },
    { id: 'profile', label: t('sidebar.nav.profile'), icon: User },
    { id: 'skills', label: t('sidebar.nav.skills'), icon: Sliders },
    {
      id: 'blacklist',
      label: t('sidebar.nav.blacklist'),
      icon: ShieldBan,
      badge: stats?.bad_boards_count,
    },
  ]

  return (
    <aside className="w-60 shrink-0 border-r border-zinc-800/80 bg-zinc-950 flex flex-col h-screen select-none">
      {/* Brand */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-800/80">
        <div className="flex items-center gap-2.5">
          <svg
            viewBox="0 0 512 512"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-7 h-7 rounded-lg shadow-sm shadow-indigo-500/20 shrink-0"
            aria-label="Job Filter"
          >
            <defs>
              <linearGradient id="jf-sb-bg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#4F46E5" />
                <stop offset="100%" stopColor="#1D4ED8" />
              </linearGradient>
              <linearGradient id="jf-sb-dot" x1="330" y1="316" x2="382" y2="368" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#6EE7B7" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            </defs>
            <rect width="512" height="512" rx="114" fill="url(#jf-sb-bg)" />
            <rect x="3" y="3" width="506" height="506" rx="111" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="6" />
            <rect x="108" y="148" width="296" height="44" rx="22" fill="#FFFFFF" />
            <rect x="152" y="234" width="208" height="44" rx="22" fill="#FFFFFF" fillOpacity="0.82" />
            <rect x="196" y="320" width="104" height="44" rx="22" fill="#FFFFFF" fillOpacity="0.64" />
            <circle cx="356" cy="342" r="26" fill="url(#jf-sb-dot)" />
          </svg>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
              Job Filter
              {stats?.app_version && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                  v{stats.app_version}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Primary CTA: Launch Search / Pipeline */}
      <div className="p-3 border-b border-zinc-800/60">
        <button
          onClick={onOpenPipeline}
          className={cn(
            'w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer shadow-sm',
            pipelineRunning
              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/20'
              : active === 'search'
                ? 'bg-indigo-500 text-white ring-2 ring-indigo-400/40'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
          )}
        >
          {pipelineRunning ? (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              {t('sidebar.pipelineRunning')}
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              {t('sidebar.launchSearch')}
            </>
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-6">
        <div>
          <div className="px-2.5 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            {t('sidebar.section.workspace')}
          </div>
          <div className="space-y-0.5">
            {workItems.map((item) => {
              const Icon = item.icon
              const isActive = active === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => onSelect(item.id)}
                  className={cn(
                    'w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer',
                    isActive
                      ? 'bg-zinc-800/90 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={cn(
                        'w-4 h-4',
                        isActive ? 'text-indigo-400' : 'text-zinc-500'
                      )}
                    />
                    {item.label}
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={cn(
                        'text-[11px] font-mono px-1.5 py-0.5 rounded-md border',
                        item.accent ?? 'text-zinc-400 bg-zinc-900 border-zinc-800'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <div className="px-2.5 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            {t('sidebar.section.settings')}
          </div>
          <div className="space-y-0.5">
            {settingsItems.map((item) => {
              const Icon = item.icon
              const isActive = active === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => onSelect(item.id)}
                  className={cn(
                    'w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer',
                    isActive
                      ? 'bg-zinc-800/90 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={cn(
                        'w-4 h-4',
                        isActive ? 'text-indigo-400' : 'text-zinc-500'
                      )}
                    />
                    {item.label}
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-zinc-900 text-zinc-400 border border-zinc-800">
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </nav>

      {/* Footer actions */}
      <div className="p-3 border-t border-zinc-800/80 space-y-2 bg-zinc-950/90">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleLogs}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition cursor-pointer',
              logsOpen
                ? 'bg-zinc-800 text-zinc-100 border-zinc-700'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
            )}
          >
            <Terminal className="w-3.5 h-3.5" />
            {t('sidebar.logs')}
            {pipelineRunning && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            )}
          </button>
          <button
            onClick={onRescore}
            disabled={rescoring}
            title={t('sidebar.rescoreTitle')}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', rescoring && 'animate-spin')} />
          </button>
        </div>
        <div className="flex items-center justify-between px-1 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <Globe className="w-3 h-3 text-zinc-500" />
            {t('sidebar.language')}
          </span>
          <div className="inline-flex p-0.5 rounded-md bg-zinc-900 border border-zinc-800">
            <button
              type="button"
              onClick={() => setLang('ru')}
              className={cn(
                'px-2 py-0.5 rounded text-[10px] font-mono font-medium transition cursor-pointer',
                lang === 'ru'
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              RU
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={cn(
                'px-2 py-0.5 rounded text-[10px] font-mono font-medium transition cursor-pointer',
                lang === 'en'
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              EN
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between px-1 text-[11px] text-zinc-500">
          <span>{t('sidebar.totalInDb')}</span>
          <span className="font-mono text-zinc-300">{stats?.total_in_db ?? '—'}</span>
        </div>
        <a
          href="https://www.donationalerts.com/r/vladlerkin"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 hover:border-amber-400/40 transition"
        >
          <Heart className="w-3.5 h-3.5 text-amber-400" />
          {t('sidebar.supportProject')}
        </a>
      </div>
    </aside>
  )
}
