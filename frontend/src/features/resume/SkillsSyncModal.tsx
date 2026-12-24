import type { Dispatch, SetStateAction } from 'react'
import { Check, Loader2, X } from 'lucide-react'
import type { ResumeSkillsDiffResponse } from '@/api/types'
import { cn } from '@/lib/utils'

interface SkillsSyncModalProps {
  isRu: boolean
  diffModal: Pick<ResumeSkillsDiffResponse, 'skills_diff' | 'available_categories'>
  selectedSkillIds: Set<string>
  rescoreOnSync: boolean
  applyingSync: boolean
  onToggleSkill: (skillId: string, checked: boolean) => void
  onChangeCategory: (skillId: string, categoryId: string) => void
  onChangeRescore: (checked: boolean) => void
  onApply: () => void
  onClose: () => void
}

export function SkillsSyncModal({
  isRu,
  diffModal,
  selectedSkillIds,
  rescoreOnSync,
  applyingSync,
  onToggleSkill,
  onChangeCategory,
  onChangeRescore,
  onApply,
  onClose,
}: SkillsSyncModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[85vh] rounded-2xl border border-zinc-800 bg-zinc-900 flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              {isRu ? 'Синхронизация навыков из опыта работы' : 'Sync Skills from Work Experience'}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {isRu
                ? 'Годы опыта рассчитаны автоматически по датам мест работы (с объединением пересекающихся периодов)'
                : 'Years of experience calculated deterministically from role dates (merging overlapping intervals)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-1.5">
          {diffModal.skills_diff.map((s) => {
            const checked = selectedSkillIds.has(s.skill_id)
            const yrs = s.new_years ?? s.years_experience ?? 0
            const pts = s.new_points ?? s.weight_points ?? 0
            return (
              <div
                key={s.skill_id}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs',
                  checked
                    ? 'bg-indigo-500/10 border-indigo-500/30'
                    : 'bg-zinc-950/60 border-zinc-800/80 opacity-75'
                )}
              >
                <label className="flex items-center gap-2.5 cursor-pointer min-w-[200px]">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => onToggleSkill(s.skill_id, e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-950 text-indigo-500"
                  />
                  <span className="font-medium text-zinc-100">{s.name}</span>
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded text-[10px] font-mono uppercase',
                      s.status === 'new'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : s.status === 'updated'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-zinc-800 text-zinc-400'
                    )}
                  >
                    {s.status}
                  </span>
                </label>

                <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-300">
                  {s.new_last_used_year != null && (
                    <span className="px-1.5 py-0.5 rounded bg-zinc-800/80 text-zinc-400 border border-zinc-700 text-[10px]">
                      {s.new_last_used_year}
                    </span>
                  )}
                  <span>
                    {s.old_years != null && s.status === 'updated' && s.old_years !== yrs ? (
                      <>
                        <span className="text-zinc-500 line-through">{s.old_years}y</span>
                        <span className="text-zinc-500 mx-1">→</span>
                      </>
                    ) : null}
                    <strong className="text-emerald-300">{yrs}y</strong>
                  </span>
                  <span className="text-zinc-400">
                    (
                    {s.old_points != null && s.status === 'updated' && s.old_points !== pts ? (
                      <>
                        <span className="text-zinc-500 line-through">{s.old_points}</span>
                        <span className="text-zinc-500 mx-1">→</span>
                      </>
                    ) : null}
                    <span className="text-indigo-300">{pts} pts</span>)
                  </span>
                  <select
                    value={s.category_id}
                    onChange={(e) => onChangeCategory(s.skill_id, e.target.value)}
                    className="px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-200"
                  >
                    {diffModal.available_categories.map((c) => (
                      <option key={c.category_id} value={c.category_id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )
          })}
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-950/60">
          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rescoreOnSync}
              onChange={(e) => onChangeRescore(e.target.checked)}
              className="rounded border-zinc-700 bg-zinc-950 text-indigo-500"
            />
            {isRu ? 'Пересчитать скоринг всех вакансий сразу' : 'Rescore all vacancies immediately'}
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
            >
              {isRu ? 'Отмена' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={onApply}
              disabled={applyingSync || selectedSkillIds.size === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 cursor-pointer"
            >
              {applyingSync ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              {isRu ? `Применить (${selectedSkillIds.size})` : `Apply (${selectedSkillIds.size})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export type { Dispatch, SetStateAction }
