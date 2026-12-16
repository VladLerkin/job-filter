import { useEffect, useState } from 'react'
import { Brain, CheckCircle2, Clipboard, Copy, ExternalLink, Mail, PlusCircle, RefreshCw, X } from 'lucide-react'
import { api } from '@/api/client'
import type {
  DiscoveredApplicationItem,
  GmailImapStatusResponse,
  TrackerSyncResponse,
} from '@/api/types'
import { useI18n } from '@/i18n'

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
  const { t } = useI18n()
  const [mode, setMode] = useState<'gmail' | 'manual'>('gmail')
  const [promptText, setPromptText] = useState('')
  const [reportText, setReportText] = useState('')
  const [loadingPrompt, setLoadingPrompt] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncingGmail, setSyncingGmail] = useState(false)
  const [gmailStatus, setGmailStatus] = useState<GmailImapStatusResponse | null>(null)
  const [gmailDays, setGmailDays] = useState(30)
  const [result, setResult] = useState<TrackerSyncResponse | null>(null)
  const [selectedDiscovered, setSelectedDiscovered] = useState<Record<number, boolean>>({})
  const [approving, setApproving] = useState(false)
  const [approvedCount, setApprovedCount] = useState<number | null>(null)

  useEffect(() => {
    if (!open) return
    setMode('gmail')
    setResult(null)
    setSelectedDiscovered({})
    setApprovedCount(null)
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
          ? t('trackerSync.copiedGemini')
          : t('trackerSync.copiedClipboard')
      )
      if (openGemini) {
        window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer')
      }
    } catch {
      onToast(t('trackerSync.copyFailed'))
    }
  }

  const pasteReport = async () => {
    try {
      const text = await navigator.clipboard.readText()
      setReportText(text)
    } catch {
      onToast(t('common.clipboardError'))
    }
  }

  const initDiscoveredSelection = (items?: DiscoveredApplicationItem[]) => {
    const next: Record<number, boolean> = {}
    if (items && items.length > 0) {
      items.forEach((_, idx) => {
        next[idx] = true
      })
    }
    setSelectedDiscovered(next)
    setApprovedCount(null)
  }

  const runSync = async () => {
    if (!reportText.trim()) {
      onToast(t('trackerSync.pasteRequired'))
      return
    }
    setSyncing(true)
    try {
      const res = await api.syncAppliedTracker(reportText.trim())
      setResult(res)
      initDiscoveredSelection(res.discovered_applications)
      onToast(t('trackerSync.syncDone', { count: res.updated_count ?? 0 }))
      onSynced()
    } catch (e) {
      onToast(t('trackerSync.syncError', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setSyncing(false)
    }
  }

  const runGmailSync = async () => {
    setSyncingGmail(true)
    try {
      const res = await api.syncAppliedTrackerGmail(gmailDays)
      setResult(res)
      initDiscoveredSelection(res.discovered_applications)
      onToast(
        t('trackerSync.gmailDone', {
          emails: res.emails_scanned ?? 0,
          updated: res.updated_count ?? 0,
        })
      )
      onSynced()
    } catch (e) {
      onToast(t('trackerSync.gmailError', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setSyncingGmail(false)
    }
  }

  const discoveredList = result?.discovered_applications ?? []
  const selectedIndices = discoveredList
    .map((_, idx) => idx)
    .filter((idx) => Boolean(selectedDiscovered[idx]))

  const toggleAllDiscovered = (checked: boolean) => {
    const next: Record<number, boolean> = {}
    discoveredList.forEach((_, idx) => {
      next[idx] = checked
    })
    setSelectedDiscovered(next)
  }

  const approveSelected = async () => {
    const itemsToApprove = selectedIndices.map((idx) => discoveredList[idx])
    if (itemsToApprove.length === 0) return
    setApproving(true)
    try {
      const res = await api.approveDiscoveredApplications(itemsToApprove)
      const addedTotal = res.created_count + res.promoted_count + res.updated_count
      setApprovedCount(addedTotal)
      onToast(
        t('trackerSync.approvedDone', {
          added: addedTotal,
          created: res.created_count,
          promoted: res.promoted_count,
        })
      )
      onSynced()
    } catch (e) {
      onToast(
        t('trackerSync.approveError', {
          error: e instanceof Error ? e.message : String(e),
        })
      )
    } finally {
      setApproving(false)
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
              {t('trackerSync.title')}
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              {mode === 'gmail'
                ? t('trackerSync.subtitleGmail')
                : t('trackerSync.subtitleManual')}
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
              {t('trackerSync.modeGmail')}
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
              {t('trackerSync.modeManual')}
            </button>
          </div>

          {/* Auto Gmail IMAP Sync */}
          {mode === 'gmail' && (
          <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-semibold text-emerald-200">
                  {t('trackerSync.gmailCardTitle')}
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
                  <option value={7}>{t('trackerSync.daysOption', { days: 7 })}</option>
                  <option value={14}>{t('trackerSync.daysOption', { days: 14 })}</option>
                  <option value={30}>{t('trackerSync.daysOption', { days: 30 })}</option>
                  <option value={60}>{t('trackerSync.daysOption', { days: 60 })}</option>
                </select>
                <button
                  type="button"
                  onClick={runGmailSync}
                  disabled={syncingGmail || syncing || (gmailStatus !== null && !gmailStatus.configured)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingGmail ? 'animate-spin' : ''}`} />
                  {syncingGmail ? t('trackerSync.checkingGmail') : t('trackerSync.syncGmail')}
                </button>
              </div>
            </div>
            {gmailStatus && !gmailStatus.configured ? (
              <p className="text-[11px] text-amber-300/90 leading-relaxed">
                {t('trackerSync.gmailNotConfiguredBefore')}{' '}
                <code className="px-1 py-0.5 rounded bg-zinc-900 text-amber-200">GMAIL_EMAIL</code>{' '}
                {t('trackerSync.gmailNotConfiguredAnd')}{' '}
                <code className="px-1 py-0.5 rounded bg-zinc-900 text-amber-200">GMAIL_APP_PASSWORD</code>{' '}
                {t('trackerSync.gmailNotConfiguredIn')}{' '}
                <code className="px-1 py-0.5 rounded bg-zinc-900 text-zinc-200">.env</code>{' '}
                {t('trackerSync.gmailNotConfiguredAfter')}
              </p>
            ) : (
              <p className="text-[11px] text-zinc-400">
                {t('trackerSync.gmailDesc')}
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
                {t('trackerSync.step1Title')}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingPrompt || !promptText}
                  onClick={() => copyPrompt(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Copy className="w-3.5 h-3.5" /> {t('trackerSync.copy')}
                </button>
                <button
                  type="button"
                  disabled={loadingPrompt || !promptText}
                  onClick={() => copyPrompt(true)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {t('trackerSync.copyGemini')} <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <details className="text-xs">
              <summary className="cursor-pointer text-zinc-500 hover:text-zinc-300 select-none">
                {t('trackerSync.showPrompt')}
              </summary>
              <textarea
                readOnly
                rows={4}
                value={loadingPrompt ? t('common.loading') : promptText}
                className="mt-2 w-full p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300 focus:outline-none"
              />
            </details>
          </div>

          {/* Step 2 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-emerald-300">
                {t('trackerSync.step2Title')}
              </label>
              <button
                type="button"
                onClick={pasteReport}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Clipboard className="w-3.5 h-3.5" /> {t('trackerSync.pasteClipboard')}
              </button>
            </div>
            <textarea
              rows={7}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder={t('trackerSync.reportPlaceholder')}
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
                {syncing ? t('trackerSync.parsingAi') : t('trackerSync.parseAndUpdate')}
              </button>
            </div>
          </div>
          </>
          )}

          {/* Result */}
          {result && (
            <div className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-500/30 space-y-2">
              <div className="text-xs font-semibold text-emerald-200">
                {result.summary || t('trackerSync.updatedRecords', { count: result.updated_count ?? 0 })}
              </div>
              {typeof result.emails_scanned === 'number' && (
                <div className="text-[11px] text-zinc-400">
                  {t('trackerSync.statsLine', {
                    scanned: result.emails_scanned,
                    matched: result.emails_matched_filter ?? 0,
                    updated: result.updated_count ?? 0,
                  })}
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
                    ? t('trackerSync.savedNoteUpdated')
                    : t('trackerSync.savedNoteNone')}
                </span>
              </div>
            </div>
          )}

          {/* Discovered new applications requiring user approval */}
          {result && discoveredList.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-500/35 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                    <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
                    {t('trackerSync.discoveredTitle', { count: discoveredList.length })}
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {t('trackerSync.discoveredSubtitle')}
                  </p>
                </div>
                {approvedCount === null && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => toggleAllDiscovered(true)}
                      className="text-amber-300 hover:text-amber-200 underline cursor-pointer"
                    >
                      {t('trackerSync.selectAll')}
                    </button>
                    <span className="text-zinc-600">·</span>
                    <button
                      type="button"
                      onClick={() => toggleAllDiscovered(false)}
                      className="text-zinc-400 hover:text-zinc-200 underline cursor-pointer"
                    >
                      {t('trackerSync.deselectAll')}
                    </button>
                  </div>
                )}
              </div>

              {approvedCount !== null ? (
                <div className="flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-950/30 border border-emerald-500/30 rounded-lg px-3 py-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t('trackerSync.approvedBanner', { count: approvedCount })}</span>
                </div>
              ) : (
                <>
                  <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
                    {discoveredList.map((item, idx) => {
                      const checked = Boolean(selectedDiscovered[idx])
                      return (
                        <label
                          key={`${item.company}-${item.title}-${idx}`}
                          className={`flex items-start gap-2.5 p-2.5 rounded-lg border transition-colors cursor-pointer ${
                            checked
                              ? 'bg-zinc-900/90 border-amber-500/40'
                              : 'bg-zinc-950/60 border-zinc-800/80 opacity-65'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedDiscovered((prev) => ({
                                ...prev,
                                [idx]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 rounded border-zinc-600 bg-zinc-900 text-amber-500 focus:ring-0 cursor-pointer"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-xs font-medium text-zinc-100 truncate">
                                {item.company}{' '}
                                <span className="text-zinc-500 font-normal">—</span>{' '}
                                <span className="text-zinc-200">{item.title}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                                  {item.existing_job_id
                                    ? t('trackerSync.badgeFromDb', {
                                        status: item.existing_user_status || 'new',
                                      })
                                    : t('trackerSync.badgeNewRecord')}
                                </span>
                                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-amber-900/40 text-amber-200 border border-amber-500/30">
                                  {item.stage}
                                </span>
                              </div>
                            </div>
                            {(item.reason || item.applied_at || item.email_url) && (
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                                <span className="line-clamp-2">{item.reason || item.email_subject || ''}</span>
                                <div className="flex items-center gap-2 shrink-0">
                                  {item.applied_at && (
                                    <span className="font-mono text-[10px] text-zinc-500">
                                      {item.applied_at}
                                    </span>
                                  )}
                                  {item.email_url && (
                                    <a
                                      href={item.email_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300"
                                    >
                                      {t('trackerSync.openEmail')}
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </label>
                      )
                    })}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={approveSelected}
                      disabled={approving || selectedIndices.length === 0}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      {approving
                        ? t('trackerSync.approving')
                        : t('trackerSync.approveSelected', { count: selectedIndices.length })}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  )
}
