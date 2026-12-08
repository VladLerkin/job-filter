import { useEffect, useState } from 'react'
import { Brain, CheckCircle2, Clipboard, Copy, ExternalLink, Mail, RefreshCw, X } from 'lucide-react'
import { api } from '@/api/client'
import type { GmailImapStatusResponse, TrackerSyncResponse } from '@/api/types'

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
  const [mode, setMode] = useState<'gmail' | 'manual'>('gmail')
  const [promptText, setPromptText] = useState('')
  const [reportText, setReportText] = useState('')
  const [loadingPrompt, setLoadingPrompt] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncingGmail, setSyncingGmail] = useState(false)
  const [gmailStatus, setGmailStatus] = useState<GmailImapStatusResponse | null>(null)
  const [gmailDays, setGmailDays] = useState(30)
  const [result, setResult] = useState<TrackerSyncResponse | null>(null)

  useEffect(() => {
    if (!open) return
    setMode('gmail')
    setResult(null)
    setLoadingPrompt(true)
    api
      .getTrackerPrompt()
      .then((res) => setPromptText(res.prompt || ''))
      .catch(() => setPromptText(''))
      .finally(() => setLoadingPrompt(false))
    api
      .getGmailImapStatus()
      .then((st) => {
        setGmailStatus(st)
        if (st.default_days) setGmailDays(st.default_days)
      })
      .catch(() => setGmailStatus(null))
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

  const runGmailSync = async () => {
    setSyncingGmail(true)
    try {
      const res = await api.syncAppliedTrackerGmail(gmailDays)
      setResult(res)
      onToast(
        `Gmail проверен (${res.emails_scanned ?? 0} писем, обновлено: ${res.updated_count ?? 0})`
      )
      onSynced()
    } catch (e) {
      onToast(`Ошибка Gmail IMAP: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setSyncingGmail(false)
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
              Синхронизация откликов с почтой
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              {mode === 'gmail'
                ? 'Проверяет свежие письма в Gmail и обновляет статусы, отказы и интервью'
                : 'Скопируйте промпт в Gemini и вставьте сводку — ИИ обновит статусы, отказы и интервью'}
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
          {/* Mode switcher */}
          <div className="inline-flex p-1 rounded-xl bg-zinc-900 border border-zinc-800 gap-1">
            <button
              type="button"
              onClick={() => setMode('gmail')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'gmail'
                  ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Gmail (авто)
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'manual'
                  ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              Вручную (Gemini)
            </button>
          </div>

          {/* Auto Gmail IMAP Sync */}
          {mode === 'gmail' && (
          <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-semibold text-emerald-200">
                  Авто-синхронизация с Gmail (IMAP)
                </span>
                {gmailStatus?.configured && gmailStatus.email_masked && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-900/50 text-emerald-300 border border-emerald-500/30">
                    {gmailStatus.email_masked}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={gmailDays}
                  onChange={(e) => setGmailDays(Number(e.target.value))}
                  disabled={syncingGmail}
                  className="px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-zinc-200 focus:outline-none"
                >
                  <option value={7}>7 дней</option>
                  <option value={14}>14 дней</option>
                  <option value={30}>30 дней</option>
                  <option value={60}>60 дней</option>
                </select>
                <button
                  type="button"
                  onClick={runGmailSync}
                  disabled={syncingGmail || syncing || (gmailStatus !== null && !gmailStatus.configured)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingGmail ? 'animate-spin' : ''}`} />
                  {syncingGmail ? 'Проверяем Gmail...' : 'Синхронизировать с Gmail'}
                </button>
              </div>
            </div>
            {gmailStatus && !gmailStatus.configured ? (
              <p className="text-[11px] text-amber-300/90 leading-relaxed">
                Чтобы включить авто-проверку почты, добавьте{' '}
                <code className="px-1 py-0.5 rounded bg-zinc-900 text-amber-200">GMAIL_EMAIL</code> и{' '}
                <code className="px-1 py-0.5 rounded bg-zinc-900 text-amber-200">GMAIL_APP_PASSWORD</code> в{' '}
                <code className="px-1 py-0.5 rounded bg-zinc-900 text-zinc-200">.env</code> проекта Job Filter.
              </p>
            ) : (
              <p className="text-[11px] text-zinc-400">
                Читает свежие письма напрямую по IMAP (не помечая прочитанными), сопоставляет с вашими Applied-вакансиями через ИИ и сохраняет прямые ссылки на письма.
              </p>
            )}
          </div>
          )}

          {/* Manual Gemini Sync */}
          {mode === 'manual' && (
          <>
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
            <div className="flex justify-end">
              <button
                type="button"
                onClick={runSync}
                disabled={syncing || syncingGmail}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5" />
                {syncing ? 'Разбираем через ИИ...' : 'Разобрать и обновить'}
              </button>
            </div>
          </div>
          </>
          )}

          {/* Result */}
          {result && (
            <div className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-500/30 space-y-2">
              <div className="text-xs font-semibold text-emerald-200">
                {result.summary || `Обновлено записей: ${result.updated_count ?? 0}`}
              </div>
              {typeof result.emails_scanned === 'number' && (
                <div className="text-[11px] text-zinc-400">
                  Проверено писем: {result.emails_scanned} · Релевантных: {result.emails_matched_filter ?? 0} · Обновлено вакансий: {result.updated_count ?? 0}
                </div>
              )}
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
                        {u.new_stage || u.stage}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="pt-1 border-t border-emerald-500/20 flex items-center gap-1.5 text-[11px] text-emerald-300/90">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {(result.updated_count ?? 0) > 0
                    ? 'Все изменения уже сохранены в базе — можно просто нажать «Закрыть».'
                    : 'Синхронизация с базой завершена, новых изменений нет — можно просто нажать «Закрыть».'}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  )
}
