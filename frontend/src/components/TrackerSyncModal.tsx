import { useEffect, useState } from 'react'
import { Brain, Clipboard, Copy, ExternalLink, X } from 'lucide-react'
import { api } from '@/api/client'
import type { TrackerSyncResponse } from '@/api/types'

interface TrackerSyncModalProps {
  open: boolean
  onClose: () => void
  onSynced: () => void
  onToast: (msg: string) => void
}

export function TrackerSyncModal({
  open,
  onClose,
  onSynced,
  onToast,
}: TrackerSyncModalProps) {
  const [promptText, setPromptText] = useState('')
  const [reportText, setReportText] = useState('')
  const [loadingPrompt, setLoadingPrompt] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [result, setResult] = useState<TrackerSyncResponse | null>(null)

  useEffect(() => {
    if (!open) return
    setResult(null)
    setLoadingPrompt(true)
    api
      .getTrackerPrompt()
      .then((res) => setPromptText(res.prompt || ''))
      .catch(() => setPromptText(''))
      .finally(() => setLoadingPrompt(false))
  }, [open])

  if (!open) return null

  const copyPrompt = async (openGemini: boolean) => {
    if (!promptText) return
    try {
      await navigator.clipboard.writeText(promptText)
      onToast(
        openGemini
          ? 'Промпт скопирован, открываю Gemini...'
          : 'Промпт скопирован в буфер'
      )
      if (openGemini) {
        window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer')
      }
    } catch {
      onToast('Не удалось скопировать в буфер')
    }
  }

  const pasteReport = async () => {
    try {
      const text = await navigator.clipboard.readText()
      setReportText(text)
    } catch {
      onToast('Нет доступа к буферу обмена')
    }
  }

  const runSync = async () => {
    if (!reportText.trim()) {
      onToast('Вставьте ответ от @job-application-tracker')
      return
    }
    setSyncing(true)
    try {
      const res = await api.syncAppliedTracker(reportText.trim())
      setResult(res)
      onToast(`Синхронизация завершена (обновлено: ${res.updated_count ?? 0})`)
      onSynced()
    } catch (e) {
      onToast(`Ошибка синхронизации: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-zinc-950 border border-zinc-800 shadow-2xl flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Синхронизация откликов с почтой (@job-application-tracker)
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Скопируйте промпт в Gemini и вставьте сводку — ИИ обновит статусы, отказы и интервью
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Step 1 */}
          <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-indigo-300">
                1. Запрос со списком ваших Applied-компаний
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingPrompt || !promptText}
                  onClick={() => copyPrompt(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Copy className="w-3.5 h-3.5" /> Копировать
                </button>
                <button
                  type="button"
                  disabled={loadingPrompt || !promptText}
                  onClick={() => copyPrompt(true)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  Копировать + Gemini <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <details className="text-xs">
              <summary className="cursor-pointer text-zinc-500 hover:text-zinc-300 select-none">
                Показать текст промпта
              </summary>
              <textarea
                readOnly
                rows={4}
                value={loadingPrompt ? 'Загрузка...' : promptText}
                className="mt-2 w-full p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300 focus:outline-none"
              />
            </details>
          </div>

          {/* Step 2 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-emerald-300">
                2. Ответ от @job-application-tracker
              </label>
              <button
                type="button"
                onClick={pasteReport}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Clipboard className="w-3.5 h-3.5" /> Вставить из буфера
              </button>
            </div>
            <textarea
              rows={7}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder="Вставьте ответ из Gemini (текст, список или таблицу)..."
              className="w-full p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 leading-relaxed focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Result */}
          {result && (
            <div className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-500/30 space-y-2">
              <div className="text-xs font-semibold text-emerald-200">
                {result.summary || `Обновлено записей: ${result.updated_count ?? 0}`}
              </div>
              {result.updates && result.updates.length > 0 && (
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {result.updates.map((u, i) => (
                    <div
                      key={i}
                      className="text-[11px] text-zinc-300 px-2.5 py-1.5 rounded bg-zinc-950/70 border border-zinc-800 flex items-center justify-between gap-2"
                    >
                      <span className="truncate font-medium">
                        {u.company} — {u.title}
                      </span>
                      <span className="font-mono text-emerald-300 shrink-0">
                        {u.new_stage}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
          >
            Закрыть
          </button>
          <button
            type="button"
            onClick={runSync}
            disabled={syncing}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Brain className="w-3.5 h-3.5" />
            {syncing ? 'Разбираем через ИИ...' : 'Разобрать и обновить'}
          </button>
        </div>
      </div>
    </div>
  )
}
