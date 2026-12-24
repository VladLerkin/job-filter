import { Check, Loader2, Sparkles, X } from 'lucide-react'
import type { CvPdfAnalysisResponse } from '@/api/types'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'

interface CvPdfAnalysisModalProps {
  isRu: boolean
  analyzingPdf: boolean
  pdfAnalysis: CvPdfAnalysisResponse | null
  pdfDiffTab: 'skills' | 'cabinet' | 'text'
  pdfSelectedSkillIds: Set<string>
  editedStructuredCv: string
  optUpdateSkills: boolean
  optUpdateCabinet: boolean
  applyingCv: boolean
  onChangeTab: (tab: 'skills' | 'cabinet' | 'text') => void
  onToggleSkill: (skillId: string, checked: boolean) => void
  onChangeStructuredCv: (val: string) => void
  onChangeOptUpdateSkills: (checked: boolean) => void
  onChangeOptUpdateCabinet: (checked: boolean) => void
  onApply: () => void
  onClose: () => void
}

export function CvPdfAnalysisModal({
  isRu,
  analyzingPdf,
  pdfAnalysis,
  pdfDiffTab,
  pdfSelectedSkillIds,
  editedStructuredCv,
  optUpdateSkills,
  optUpdateCabinet,
  applyingCv,
  onChangeTab,
  onToggleSkill,
  onChangeStructuredCv,
  onChangeOptUpdateSkills,
  onChangeOptUpdateCabinet,
  onApply,
  onClose,
}: CvPdfAnalysisModalProps) {
  const { t } = useI18n()

  return (
    <>
      {analyzingPdf && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-6 rounded-2xl bg-zinc-950 border border-zinc-800 text-center space-y-3 shadow-2xl">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
            <div className="text-sm font-semibold text-zinc-100">
              {t('profile.pdfAnalyzingTitle')}
            </div>
            <p className="text-xs text-zinc-400">{t('profile.pdfAnalyzingDesc')}</p>
          </div>
        </div>
      )}

      {pdfAnalysis && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-4xl w-full max-h-[90vh] rounded-2xl bg-zinc-950 border border-zinc-800 shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  {t('profile.diff.title')}
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                    {pdfAnalysis.filename}
                  </span>
                </h3>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  {pdfAnalysis.candidate_summary}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-2.5 border-b border-zinc-800/80 flex items-center justify-between">
              <div className="inline-flex p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs">
                <button
                  type="button"
                  onClick={() => onChangeTab('skills')}
                  className={cn(
                    'px-3 py-1 rounded-md cursor-pointer',
                    pdfDiffTab === 'skills' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                  )}
                >
                  {t('profile.diff.tabSkills', { count: pdfAnalysis.skills_diff.length })}
                </button>
                {pdfAnalysis.resume_profile && (
                  <button
                    type="button"
                    onClick={() => onChangeTab('cabinet')}
                    className={cn(
                      'px-3 py-1 rounded-md cursor-pointer',
                      pdfDiffTab === 'cabinet' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                    )}
                  >
                    {isRu ? 'Предпросмотр кабинета' : 'Resume Cabinet Preview'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChangeTab('text')}
                  className={cn(
                    'px-3 py-1 rounded-md cursor-pointer',
                    pdfDiffTab === 'text' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                  )}
                >
                  {t('profile.diff.tabText')}
                </button>
              </div>
              <span className="text-xs text-zinc-400">
                {t('profile.diff.selectedCount')}{' '}
                <strong className="text-zinc-100">{pdfSelectedSkillIds.size}</strong>
              </span>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {pdfDiffTab === 'skills' ? (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 text-[11px] text-zinc-500">
                    <tr>
                      <th className="py-2 w-8" />
                      <th className="py-2">{t('profile.diff.colStatus')}</th>
                      <th className="py-2">{t('profile.diff.colSkill')}</th>
                      <th className="py-2 text-right">{t('profile.diff.colYears')}</th>
                      <th className="py-2 text-right">{t('profile.diff.colPoints')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {pdfAnalysis.skills_diff.map((s) => {
                      const checked = pdfSelectedSkillIds.has(s.skill_id)
                      return (
                        <tr key={s.skill_id} className="hover:bg-zinc-900/40">
                          <td className="py-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => onToggleSkill(s.skill_id, e.target.checked)}
                            />
                          </td>
                          <td className="py-2">
                            <span
                              className={cn(
                                'text-[10px] px-1.5 py-0.5 rounded border uppercase',
                                s.status === 'new'
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : s.status === 'updated'
                                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                                    : 'bg-zinc-900 text-zinc-500 border-zinc-800'
                              )}
                            >
                              {s.status}
                            </span>
                          </td>
                          <td className="py-2">
                            <div className="font-medium text-zinc-200">{s.name}</div>
                            <div className="text-[11px] text-zinc-500">{s.category_id}</div>
                          </td>
                          <td className="py-2 text-right font-mono text-zinc-300">
                            {(() => {
                              const newY = s.new_years ?? s.years_experience ?? 0
                              const showOldY =
                                s.status === 'updated' &&
                                s.old_years != null &&
                                s.old_years !== newY
                              return (
                                <>
                                  {showOldY && (
                                    <>
                                      <span className="text-zinc-500 line-through">{s.old_years}</span>
                                      <span className="text-zinc-500 mx-1">→</span>
                                    </>
                                  )}
                                  <span className={showOldY ? 'text-emerald-300 font-semibold' : ''}>
                                    {newY}
                                  </span>
                                </>
                              )
                            })()}
                          </td>
                          <td className="py-2 text-right font-mono text-indigo-300">
                            {(() => {
                              const newP = s.new_points ?? s.weight_points ?? 0
                              const showOldP =
                                s.status === 'updated' &&
                                s.old_points != null &&
                                s.old_points !== newP
                              return (
                                <>
                                  {showOldP && (
                                    <>
                                      <span className="text-zinc-500 line-through">{s.old_points}</span>
                                      <span className="text-zinc-500 mx-1">→</span>
                                    </>
                                  )}
                                  <span className={showOldP ? 'text-indigo-300 font-semibold' : ''}>
                                    {newP}
                                  </span>
                                </>
                              )
                            })()}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              ) : pdfDiffTab === 'cabinet' && pdfAnalysis.resume_profile ? (
                <div className="space-y-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-1">
                    <div className="text-sm font-semibold text-zinc-100">
                      {pdfAnalysis.resume_profile.personal?.full_name || '—'}
                      {pdfAnalysis.resume_profile.personal?.position
                        ? ` — ${pdfAnalysis.resume_profile.personal.position}`
                        : ''}
                    </div>
                    <div className="text-zinc-400 flex flex-wrap gap-x-3 gap-y-1">
                      {[
                        pdfAnalysis.resume_profile.personal?.location,
                        pdfAnalysis.resume_profile.personal?.email,
                        pdfAnalysis.resume_profile.personal?.phone,
                        pdfAnalysis.resume_profile.personal?.linkedin,
                        pdfAnalysis.resume_profile.personal?.github,
                      ]
                        .filter(Boolean)
                        .map((item, i) => (
                          <span key={i}>{item}</span>
                        ))}
                    </div>
                  </div>

                  {(pdfAnalysis.resume_profile.summary?.headline ||
                    pdfAnalysis.resume_profile.summary?.text) && (
                    <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-1">
                      <div className="text-[11px] font-semibold uppercase text-zinc-400">
                        {isRu ? 'О себе (Summary)' : 'Summary'}
                      </div>
                      {pdfAnalysis.resume_profile.summary?.headline && (
                        <div className="font-medium text-zinc-200">
                          {pdfAnalysis.resume_profile.summary.headline}
                        </div>
                      )}
                      {pdfAnalysis.resume_profile.summary?.text && (
                        <p className="text-zinc-300 leading-relaxed">
                          {pdfAnalysis.resume_profile.summary.text}
                        </p>
                      )}
                    </div>
                  )}

                  {(pdfAnalysis.resume_profile.experience || []).length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase text-zinc-400">
                        {isRu
                          ? `Опыт работы (${pdfAnalysis.resume_profile.experience.length})`
                          : `Work Experience (${pdfAnalysis.resume_profile.experience.length})`}
                      </div>
                      {pdfAnalysis.resume_profile.experience.map((exp, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-zinc-100">
                              {exp.role} {exp.company ? `— ${exp.company}` : ''}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-400">
                              {exp.start_date} – {exp.is_current ? 'Present' : exp.end_date || '—'}
                            </span>
                          </div>
                          {(exp.bullets || []).length > 0 && (
                            <ul className="list-disc pl-4 space-y-0.5 text-zinc-300">
                              {exp.bullets.map((b, bi) => (
                                <li key={bi}>{b}</li>
                              ))}
                            </ul>
                          )}
                          {(exp.tech_stack || []).length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {exp.tech_stack.map((tech, ti) => (
                                <span
                                  key={ti}
                                  className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-[10px]"
                                >
                                  {tech}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {(pdfAnalysis.resume_profile.skills || []).length > 0 && (
                    <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase text-zinc-400">
                        {isRu
                          ? `Навыки (${pdfAnalysis.resume_profile.skills.length})`
                          : `Skills (${pdfAnalysis.resume_profile.skills.length})`}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {pdfAnalysis.resume_profile.skills.map((sk, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 text-[11px]"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800">
                      <div className="text-[11px] font-semibold uppercase text-zinc-400 mb-1">
                        {isRu ? 'Образование' : 'Education'}
                      </div>
                      <div className="text-zinc-300">
                        {(pdfAnalysis.resume_profile.education || []).length}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800">
                      <div className="text-[11px] font-semibold uppercase text-zinc-400 mb-1">
                        {isRu ? 'Сертификаты' : 'Certifications'}
                      </div>
                      <div className="text-zinc-300">
                        {(pdfAnalysis.resume_profile.certifications || []).length}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800">
                      <div className="text-[11px] font-semibold uppercase text-zinc-400 mb-1">
                        {isRu ? 'Языки' : 'Languages'}
                      </div>
                      <div className="text-zinc-300">
                        {(pdfAnalysis.resume_profile.languages || [])
                          .map((l) => `${l.language}${l.level ? ` (${l.level})` : ''}`)
                          .join(', ') || '0'}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <textarea
                  rows={16}
                  value={editedStructuredCv}
                  onChange={(e) => onChangeStructuredCv(e.target.value)}
                  className="w-full p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-200 focus:outline-none"
                />
              )}
            </div>

            <div className="px-6 py-4 border-t border-zinc-800 space-y-3">
              <div className="flex flex-wrap gap-4 text-xs text-zinc-300">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={optUpdateSkills}
                    onChange={(e) => onChangeOptUpdateSkills(e.target.checked)}
                  />
                  {t('profile.diff.optUpdateSkills')}
                </label>
                {pdfAnalysis.resume_profile && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-emerald-300">
                    <input
                      type="checkbox"
                      checked={optUpdateCabinet}
                      onChange={(e) => onChangeOptUpdateCabinet(e.target.checked)}
                    />
                    {isRu
                      ? 'Обновить Кабинет резюме (сначала автобэкап текущей версии)'
                      : 'Update Resume Cabinet (auto-saves backup first)'}
                  </label>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={onApply}
                  disabled={applyingCv}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {applyingCv ? t('profile.diff.applying') : t('profile.diff.apply')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
