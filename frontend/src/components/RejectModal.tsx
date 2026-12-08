import { useState } from 'react'
import { X } from 'lucide-react'
import type { JobItem } from '@/api/types'

const REJECT_PRESETS = [
  {
    label: 'Локация / Гражданство',
    value: 'Не подходит локация / гражданство / только определенные страны',
  },
  {
    label: 'Стек технологий',
    value: 'Не подходит технологический стек или опыт',
  },
  {
    label: 'Уровень сеньорити',
    value: 'Несоответствие грейда (слишком высокий/низкий, менеджмент)',
  },
  {
    label: 'Зарплата / Условия',
    value: 'Не устраивает компенсация / условия труда / гибрид',
  },
  {
    label: 'Компания / Домен',
    value: 'Неинтересная сфера / компания',
  },
  {
    label: 'Английский C1/C2',
    value: 'Требуется слишком высокий уровень английского (C1/C2/Native)',
  },
  {
    label: 'Вакансия уже закрыта',
    value: 'Вакансия уже закрыта / недоступна',
  },
  {
    label: 'Форма с ошибками',
    value: 'Форма с ошибками, невозможно заполнить форму',
  },
]

interface RejectModalProps {
  job: JobItem | null
  onClose: () => void
  onConfirm: (jobId: string, reason: string) => void
}

export function RejectModal({ job, onClose, onConfirm }: RejectModalProps) {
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
              Почему вакансия не подошла?
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5 line-clamp-1">
              {job.title} @ {job.company || 'Unknown'}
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
          {REJECT_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setReason(p.value)}
              className="px-2.5 py-1 rounded-lg text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 hover:border-zinc-700 transition cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          autoFocus
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Причина (сохраняется для аналитики и обучения фильтров)..."
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-rose-500/70"
        />

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(job.job_id, reason.trim() || 'Не подошла')
              setReason('')
            }}
            className="px-4 py-1.5 rounded-lg text-xs font-medium bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
          >
            Скрыть вакансию
          </button>
        </div>
      </div>
    </div>
  )
}
