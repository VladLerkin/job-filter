import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import type { ExperienceItem } from '@/api/types'
import { TagInput } from '@/shared/components/TagInput'

interface ExperienceSectionProps {
  isRu: boolean
  isOpen: boolean
  experience: ExperienceItem[]
  onToggleOpen: () => void
  onAdd: () => void
  onMove: (idx: number, dir: -1 | 1) => void
  onRemove: (idx: number) => void
  onUpdate: (idx: number, patch: Partial<ExperienceItem>) => void
}

export function ExperienceSection({
  isRu,
  isOpen,
  experience,
  onToggleOpen,
  onAdd,
  onMove,
  onRemove,
  onUpdate,
}: ExperienceSectionProps) {
  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
      <div className="px-4 py-3 flex items-center justify-between hover:bg-zinc-900 transition">
        <button
          type="button"
          onClick={onToggleOpen}
          className="flex-1 flex items-center gap-2 text-left cursor-pointer"
        >
          {isOpen ? (
            <ChevronDown className="w-4 h-4 text-zinc-400" />
          ) : (
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          )}
          <span className="text-sm font-semibold text-zinc-100">
            {isRu ? `3. Опыт работы (${experience.length})` : `3. Work Experience (${experience.length})`}
          </span>
        </button>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-medium cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {isRu ? 'Добавить опыт' : 'Add Role'}
        </button>
      </div>
      {isOpen && (
        <div className="p-4 pt-2 border-t border-zinc-800/70 space-y-4">
          {experience.map((exp, idx) => (
            <div
              key={exp.id || idx}
              className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-indigo-300">
                  #{idx + 1} {exp.role || (isRu ? 'Новая позиция' : 'New Role')}{' '}
                  {exp.company ? `— ${exp.company}` : ''}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onMove(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded hover:bg-zinc-800 text-zinc-400 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMove(idx, 1)}
                    disabled={idx === experience.length - 1}
                    className="p-1 rounded hover:bg-zinc-800 text-zinc-400 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(idx)}
                    className="p-1 rounded hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={exp.role}
                  onChange={(e) => onUpdate(idx, { role: e.target.value })}
                  placeholder={isRu ? 'Должность' : 'Role / Title'}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  value={exp.company}
                  onChange={(e) => onUpdate(idx, { company: e.target.value })}
                  placeholder={isRu ? 'Компания' : 'Company'}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  value={exp.employment_type}
                  onChange={(e) => onUpdate(idx, { employment_type: e.target.value })}
                  placeholder={isRu ? 'Тип занятости (Full-time)' : 'Employment type (Full-time)'}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  value={exp.location}
                  onChange={(e) => onUpdate(idx, { location: e.target.value })}
                  placeholder={isRu ? 'Локация / Remote' : 'Location / Remote'}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                <label className="block space-y-1">
                  <span className="text-[10px] text-zinc-500">
                    {isRu ? 'Начало (YYYY-MM)' : 'Start (YYYY-MM)'}
                  </span>
                  <input
                    type="text"
                    value={exp.start_date}
                    onChange={(e) => onUpdate(idx, { start_date: e.target.value })}
                    placeholder="2023-01"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-indigo-500"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-zinc-500">
                    {isRu ? 'Окончание (YYYY-MM)' : 'End (YYYY-MM)'}
                  </span>
                  <input
                    type="text"
                    value={exp.end_date}
                    disabled={exp.is_current}
                    onChange={(e) => onUpdate(idx, { end_date: e.target.value })}
                    placeholder={exp.is_current ? 'Present' : '2025-12'}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 disabled:opacity-40 focus:outline-none focus:border-indigo-500"
                  />
                </label>
                <label className="inline-flex items-center gap-2 pt-4 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exp.is_current}
                    onChange={(e) =>
                      onUpdate(idx, {
                        is_current: e.target.checked,
                        end_date: e.target.checked ? '' : exp.end_date,
                      })
                    }
                    className="rounded border-zinc-700 bg-zinc-900 text-indigo-500"
                  />
                  {isRu ? 'По настоящее время' : 'Current role'}
                </label>
              </div>

              <input
                type="text"
                value={exp.company_description}
                onChange={(e) => onUpdate(idx, { company_description: e.target.value })}
                placeholder={
                  isRu
                    ? 'Краткое описание компании (опционально)'
                    : 'Short company description (optional)'
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
              />

              {/* Bullets */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-zinc-400">
                    {isRu
                      ? 'Достижения и задачи (буллиты)'
                      : 'Achievements & Responsibilities (bullets)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdate(idx, { bullets: [...exp.bullets, ''] })}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> {isRu ? 'Буллит' : 'Bullet'}
                  </button>
                </div>
                {exp.bullets.map((b, bIdx) => (
                  <div key={bIdx} className="flex gap-1.5 items-start">
                    <span className="pt-2 text-zinc-500 text-xs">•</span>
                    <textarea
                      rows={2}
                      value={b}
                      onChange={(e) => {
                        const nextBullets = [...exp.bullets]
                        nextBullets[bIdx] = e.target.value
                        onUpdate(idx, { bullets: nextBullets })
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate(idx, {
                          bullets: exp.bullets.filter((_, i) => i !== bIdx),
                        })
                      }
                      className="p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Tech Stack */}
              <div className="space-y-1.5 pt-1 border-t border-zinc-800/60">
                <span className="text-[11px] font-medium text-emerald-400">
                  {isRu
                    ? `Tech Stack на этой позиции (${exp.tech_stack.length}) — используется для расчёта стажа и ATS PDF`
                    : `Role Tech Stack (${exp.tech_stack.length}) — used for skill-year calculation & ATS PDF`}
                </span>
                <TagInput
                  tags={exp.tech_stack}
                  onChange={(next) => onUpdate(idx, { tech_stack: next })}
                  placeholder={
                    isRu
                      ? 'Добавить технологии через запятую и Enter...'
                      : 'Add skills (comma-separated) + Enter...'
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
