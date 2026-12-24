import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Info,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import type { AtsPreflightCheckResponse, PdfExportOptions, ResumeProfile } from '@/api/types'
import { cn } from '@/lib/utils'
import { EXPORT_CHECKBOXES } from './constants'

interface AtsExportPanelProps {
  isRu: boolean
  profile: ResumeProfile
  syncCvText: boolean
  syncingMarkdown: boolean
  previewingText: boolean
  checkingAts: boolean
  atsCheck: AtsPreflightCheckResponse | null
  onToggleExportOption: (key: keyof PdfExportOptions, checked: boolean) => void
  onSyncMarkdownToProfile: () => void
  onChangeSyncCvText: (checked: boolean) => void
  onPreviewAtsText: () => void
  onRecheckAts: () => void
}

export function AtsExportPanel({
  isRu,
  profile,
  syncCvText,
  syncingMarkdown,
  previewingText,
  checkingAts,
  atsCheck,
  onToggleExportOption,
  onSyncMarkdownToProfile,
  onChangeSyncCvText,
  onPreviewAtsText,
  onRecheckAts,
}: AtsExportPanelProps) {
  return (
    <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-0">
      {/* PDF Export Options */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">
            {isRu ? 'Настройки ATS PDF' : 'ATS PDF Export Options'}
          </h2>
        </div>

        <div className="space-y-2">
          {EXPORT_CHECKBOXES.map((cb) => (
            <label
              key={cb.key}
              className={cn(
                'flex items-start gap-2.5 text-xs cursor-pointer p-1.5 rounded-lg transition',
                cb.highlight
                  ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-200'
                  : 'text-zinc-300 hover:bg-zinc-800/50'
              )}
            >
              <input
                type="checkbox"
                checked={profile.export_options[cb.key]}
                onChange={(e) => onToggleExportOption(cb.key, e.target.checked)}
                className="mt-0.5 rounded border-zinc-700 bg-zinc-950 text-indigo-500"
              />
              <span>{isRu ? cb.labelRu : cb.labelEn}</span>
            </label>
          ))}
        </div>

        <div className="pt-2 border-t border-zinc-800/80 space-y-2">
          <button
            type="button"
            onClick={onSyncMarkdownToProfile}
            disabled={syncingMarkdown}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-200 border border-indigo-500/35 transition cursor-pointer disabled:opacity-50"
          >
            {syncingMarkdown ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            )}
            {isRu ? 'Обновить Markdown CV для LLM' : 'Update Profile CV Markdown (for LLM)'}
          </button>

          <label className="flex items-start gap-2 text-xs text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={syncCvText}
              onChange={(e) => onChangeSyncCvText(e.target.checked)}
              className="mt-0.5 rounded border-zinc-700 bg-zinc-950 text-indigo-500"
            />
            <span>
              {isRu
                ? 'Также автообновлять Markdown CV при нажатии «Сохранить»'
                : 'Also auto-update CV Markdown when clicking Save'}
            </span>
          </label>

          <button
            type="button"
            onClick={onPreviewAtsText}
            disabled={previewingText}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition cursor-pointer disabled:opacity-50"
          >
            {previewingText ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
            {isRu ? 'Посмотреть сырой текст (как видит ATS)' : 'Preview Raw ATS Text'}
          </button>
        </div>
      </div>

      {/* ATS Pre-Flight Check */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">
            {isRu ? 'Проверка ATS' : 'ATS Pre-Flight Check'}
          </h2>
          <button
            type="button"
            onClick={onRecheckAts}
            disabled={checkingAts}
            className="text-xs text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={cn('w-3 h-3', checkingAts && 'animate-spin')} />
            {isRu ? 'Проверить' : 'Re-check'}
          </button>
        </div>

        {atsCheck ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg bg-zinc-950 border border-zinc-800">
              <span className="text-xs text-zinc-400">
                {isRu ? 'Готовность к ATS' : 'ATS Readiness'}
              </span>
              <span
                className={cn(
                  'text-lg font-mono font-bold',
                  atsCheck.score >= 85
                    ? 'text-emerald-400'
                    : atsCheck.score >= 65
                      ? 'text-amber-400'
                      : 'text-rose-400'
                )}
              >
                {atsCheck.score}/100
              </span>
            </div>

            {atsCheck.warnings.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {isRu ? 'Все ключевые проверки ATS пройдены!' : 'All key ATS checks passed!'}
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                {atsCheck.warnings.map((w, i) => (
                  <div
                    key={`${w.code}-${i}`}
                    className={cn(
                      'p-2.5 rounded-lg border text-xs space-y-1.5',
                      w.severity === 'error'
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                        : w.severity === 'warning'
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                          : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-200'
                    )}
                  >
                    <div className="flex items-start gap-1.5">
                      {w.severity === 'info' ? (
                        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      )}
                      <span>{w.message}</span>
                    </div>
                    {w.items && w.items.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {w.items.map((item) => (
                          <span
                            key={item}
                            className="px-1.5 py-0.5 rounded bg-zinc-950/70 text-[10px] font-mono text-amber-300 border border-amber-500/20"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-zinc-500">
            {isRu ? 'Нажмите «Проверить» для анализа профиля.' : 'Click Re-check to analyze your profile.'}
          </p>
        )}
      </div>
    </div>
  )
}
