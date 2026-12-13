import { useState } from 'react'
import { X } from 'lucide-react'
import type { JobItem } from '@/api/types'
import { useI18n, type TranslationKey } from '@/i18n'

const REJECT_PRESET_KEYS: { labelKey: TranslationKey; valueKey: TranslationKey }[] = [
  { labelKey: 'rejectModal.preset.location.label', valueKey: 'rejectModal.preset.location.value' },
  { labelKey: 'rejectModal.preset.stack.label', valueKey: 'rejectModal.preset.stack.value' },
  { labelKey: 'rejectModal.preset.seniority.label', valueKey: 'rejectModal.preset.seniority.value' },
  { labelKey: 'rejectModal.preset.salary.label', valueKey: 'rejectModal.preset.salary.value' },
  { labelKey: 'rejectModal.preset.company.label', valueKey: 'rejectModal.preset.company.value' },
  { labelKey: 'rejectModal.preset.english.label', valueKey: 'rejectModal.preset.english.value' },
  { labelKey: 'rejectModal.preset.closed.label', valueKey: 'rejectModal.preset.closed.value' },
  { labelKey: 'rejectModal.preset.brokenForm.label', valueKey: 'rejectModal.preset.brokenForm.value' },
]

interface RejectModalProps {
  job: JobItem | null
  onClose: () => void
  onConfirm: (jobId: string, reason: string) => void
}

export function RejectModal({ job, onClose, onConfirm }: RejectModalProps) {
  const { t } = useI18n()
  const [reason, setReason] = useState('')

  if (!job) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-zinc-950 border border-zinc-800 shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              {t('rejectModal.title')}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5 line-clamp-1">
              {job.title} @ {job.company || t('common.unknown')}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {REJECT_PRESET_KEYS.map((p) => (
            <button
              key={p.labelKey}
              type="button"
              onClick={() => setReason(t(p.valueKey))}
              className="px-2.5 py-1 rounded-lg text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 hover:border-zinc-700 transition cursor-pointer"
            >
              {t(p.labelKey)}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          autoFocus
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('rejectModal.placeholder')}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-rose-500/70"
        />

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(job.job_id, reason.trim() || t('rejectModal.defaultReason'))
              setReason('')
            }}
            className="px-4 py-1.5 rounded-lg text-xs font-medium bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
          >
            {t('rejectModal.confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
