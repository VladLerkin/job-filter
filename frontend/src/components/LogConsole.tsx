import { useEffect, useRef } from 'react'
import { Square, Terminal, Trash2, X } from 'lucide-react'
import { api } from '@/api/client'
import { useI18n } from '@/i18n'

interface LogConsoleProps {
  open: boolean
  running: boolean
  logs: string[]
  onClear: () => void
  onClose: () => void
}

export function LogConsole({
  open,
  running,
  logs,
  onClear,
  onClose,
}: LogConsoleProps) {
  const { t } = useI18n()
  const preRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    if (open && preRef.current) {
      preRef.current.scrollTop = preRef.current.scrollHeight
    }
  }, [logs, open])

  if (!open) return null

  return (
    <div className="h-56 border-t border-zinc-800 bg-zinc-950 flex flex-col shrink-0">
      <div className="h-9 px-4 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/50">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
          <Terminal className="w-3.5 h-3.5 text-indigo-400" />
          <span>{t('logConsole.title')}</span>
          {running && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              {t('logConsole.running')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {running && (
            <button
              onClick={() => api.stopPipeline().catch(() => {})}
              className="px-2 py-1 rounded text-[11px] bg-rose-600/20 text-rose-300 border border-rose-500/30 hover:bg-rose-600/30 flex items-center gap-1 cursor-pointer"
            >
              <Square className="w-3 h-3" /> {t('logConsole.stop')}
            </button>
          )}
          <button
            onClick={onClear}
            className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
            title={t('logConsole.clear')}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
            title={t('logConsole.collapse')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <pre
        ref={preRef}
        className="flex-1 overflow-y-auto p-3 text-[11px] font-mono text-zinc-300 leading-relaxed whitespace-pre-wrap select-text"
      >
        {logs.length > 0 ? logs.join('\n') : t('logConsole.empty')}
      </pre>
    </div>
  )
}
