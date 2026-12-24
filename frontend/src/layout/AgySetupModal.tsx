import { useState } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  Terminal,
  X,
} from 'lucide-react'
import type { LlmStatusResponse } from '@/api/types'
import { useI18n } from '@/i18n'

interface AgySetupModalProps {
  open: boolean
  status?: LlmStatusResponse
  checking: boolean
  onCheckAgain: () => void
  onClose: () => void
}

function CopyableCode({ code, copyTitle }: { code: string; copyTitle: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-xs text-zinc-200">
      <code className="truncate">{code}</code>
      <button
        type="button"
        onClick={handleCopy}
        title={copyTitle}
        className="shrink-0 p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition cursor-pointer"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-emerald-400" />
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
      </button>
    </div>
  )
}

export function AgySetupModal({
  open,
  status,
  checking,
  onCheckAgain,
  onClose,
}: AgySetupModalProps) {
  const { t } = useI18n()
  if (!open) return null

  const docsUrl = status?.docs_url || 'https://antigravity.google/docs/getting-started'
  const dataDir = status?.data_dir || ''

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                {t('agyModal.title')}
              </h2>
              <p className="text-xs text-zinc-400">
                {t('agyModal.subtitlePrefix')} <code className="text-zinc-300">agy</code> {t('agyModal.subtitleSuffix')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs text-zinc-300 leading-relaxed">
          <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/80 text-zinc-400">
            {t('agyModal.introBefore')} <span className="text-zinc-200 font-medium">Antigravity CLI (agy)</span>{' '}
            {t('agyModal.introMid')}{' '}
            <span className="text-zinc-200">{t('agyModal.introPendingTab')}</span>.
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="font-medium text-zinc-100 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center justify-center text-[11px] font-mono">
                  1
                </span>
                {t('agyModal.step1TitlePrefix')} <code className="text-indigo-300">agy</code>
              </div>
              <p className="text-zinc-400 pl-7">
                {t('agyModal.step1Desc')}
              </p>
              <div className="pl-7 pt-0.5">
                <a
                  href={docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition"
                >
                  {t('agyModal.step1Cta')}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-medium text-zinc-100 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center justify-center text-[11px] font-mono">
                  2
                </span>
                {t('agyModal.step2TitlePrefix')} <code className="text-indigo-300">agy</code> {t('agyModal.step2TitleSuffix')}
              </div>
              <div className="pl-7 space-y-1.5">
                <CopyableCode code="agy models" copyTitle={t('agyModal.copyCommand')} />
                <p className="text-zinc-500 text-[11px]">
                  {t('agyModal.step2HintPrefix')} <code className="text-zinc-400">~/.local/bin</code> {t('agyModal.step2HintSuffix')}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-medium text-zinc-100 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center justify-center text-[11px] font-mono">
                  3
                </span>
                {t('agyModal.step3TitlePrefix')} <code className="text-indigo-300">agy</code> {t('agyModal.step3TitleSuffix')}
              </div>
              <div className="pl-7 space-y-1.5">
                <p className="text-zinc-400">
                  {t('agyModal.step3DescPrefix')} <code className="text-zinc-300">.env</code>
                  {dataDir ? (
                    <>
                      {' '}{t('agyModal.step3DescIn')} <code className="text-zinc-300 break-all">{dataDir}</code>
                    </>
                  ) : null}
                  :
                </p>
                <CopyableCode code={t('agyModal.envPlaceholder')} copyTitle={t('agyModal.copyCommand')} />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between gap-3">
          <div className="text-[11px] text-zinc-500 flex items-center gap-1.5 truncate">
            <Terminal className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {t('agyModal.defaultModel')} <code className="text-zinc-400">{status?.model || 'gemini-4-hydrogen-low'}</code>
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition cursor-pointer"
            >
              {t('agyModal.later')}
            </button>
            <button
              type="button"
              onClick={onCheckAgain}
              disabled={checking}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-medium transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              {t('agyModal.checkAgain')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
