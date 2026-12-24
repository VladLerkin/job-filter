import { GitCompare, History, Loader2, RotateCcw, Save, X } from 'lucide-react'
import type { ResumeProfile, ResumeProfileBackupItem } from '@/api/types'

interface ResumeBackupsModalProps {
  isRu: boolean
  profile: ResumeProfile
  backups: ResumeProfileBackupItem[]
  snapshotLabel: string
  savingSnapshot: boolean
  compareBackup: ResumeProfileBackupItem | null
  restoringId: number | null
  onChangeSnapshotLabel: (val: string) => void
  onCreateSnapshot: () => void
  onSelectCompare: (backup: ResumeProfileBackupItem | null) => void
  onRestoreBackup: (backupId: number) => void
  onClose: () => void
}

export function ResumeBackupsModal({
  isRu,
  profile,
  backups,
  snapshotLabel,
  savingSnapshot,
  compareBackup,
  restoringId,
  onChangeSnapshotLabel,
  onCreateSnapshot,
  onSelectCompare,
  onRestoreBackup,
  onClose,
}: ResumeBackupsModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[85vh] rounded-2xl border border-zinc-800 bg-zinc-900 flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-400" />
              {isRu ? 'Версии и резервные копии резюме' : 'Resume Versions & Backups'}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {isRu
                ? 'Сравнивайте сохранённые версии с текущим кабинетом или восстанавливайте в один клик'
                : 'Compare saved snapshots against your current cabinet or restore in one click'}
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

        <div className="px-5 py-3 border-b border-zinc-800/80 bg-zinc-950/50 flex flex-wrap gap-2 items-center">
          <input
            type="text"
            value={snapshotLabel}
            onChange={(e) => onChangeSnapshotLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                onCreateSnapshot()
              }
            }}
            placeholder={
              isRu
                ? 'Название снимка (например: До правок под AI)...'
                : 'Snapshot label (e.g. Before AI edits)...'
            }
            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            onClick={onCreateSnapshot}
            disabled={savingSnapshot}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 cursor-pointer"
          >
            {savingSnapshot ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {isRu ? 'Сохранить версию' : 'Save Snapshot'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {compareBackup?.resume_profile &&
            (() => {
              const snap = compareBackup.resume_profile
              const curSkills = new Set(profile.skills.map((s) => s.trim().toLowerCase()))
              const snapSkills = new Set((snap.skills || []).map((s) => s.trim().toLowerCase()))
              const addedNow = profile.skills.filter((s) => !snapSkills.has(s.trim().toLowerCase()))
              const removedNow = (snap.skills || []).filter((s) => !curSkills.has(s.trim().toLowerCase()))
              return (
                <div className="rounded-xl border border-indigo-500/35 bg-indigo-500/5 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
                      <GitCompare className="w-3.5 h-3.5" />
                      {isRu
                        ? `Сравнение: Версия #${compareBackup.backup_id} («${compareBackup.label}») → Текущая`
                        : `Compare: Version #${compareBackup.backup_id} ("${compareBackup.label}") → Current`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectCompare(null)}
                      className="text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                    >
                      {isRu ? 'Скрыть' : 'Close'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800 space-y-1">
                      <div className="text-[11px] font-medium text-zinc-400">
                        {isRu ? 'В сохранённой версии' : 'In saved version'}
                      </div>
                      <div className="text-zinc-200 font-medium">{snap.personal?.position || '—'}</div>
                      <div className="text-zinc-400">
                        {isRu ? 'Опыт:' : 'Roles:'} {(snap.experience || []).length} ·{' '}
                        {isRu ? 'Навыки:' : 'Skills:'} {(snap.skills || []).length}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800 space-y-1">
                      <div className="text-[11px] font-medium text-zinc-400">
                        {isRu ? 'В текущем кабинете' : 'In current cabinet'}
                      </div>
                      <div className="text-zinc-200 font-medium">{profile.personal.position || '—'}</div>
                      <div className="text-zinc-400">
                        {isRu ? 'Опыт:' : 'Roles:'} {profile.experience.length} ·{' '}
                        {isRu ? 'Навыки:' : 'Skills:'} {profile.skills.length}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {addedNow.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-emerald-400 font-medium mr-1">
                          {isRu ? '+ Добавлены в текущей:' : '+ Added in current:'}
                        </span>
                        {addedNow.map((s) => (
                          <span
                            key={s}
                            className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[11px]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                    {removedNow.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-rose-400 font-medium mr-1">
                          {isRu ? '− Были в той версии:' : '− Only in saved version:'}
                        </span>
                        {removedNow.map((s) => (
                          <span key={s} className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 text-[11px]">
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                    {addedNow.length === 0 && removedNow.length === 0 && (
                      <div className="text-zinc-400">
                        {isRu ? 'Общий список навыков совпадает.' : 'General skills list is identical.'}
                      </div>
                    )}
                  </div>
                </div>
              )
            })()}

          {backups.length === 0 ? (
            <div className="text-center py-8 text-xs text-zinc-500">
              {isRu
                ? 'Сохранённых версий пока нет. Нажмите «Сохранить версию» выше — или они будут создаваться автоматически при обновлении из PDF.'
                : 'No saved versions yet. Click "Save Snapshot" above, or backups will be created automatically when applying a PDF to the cabinet.'}
            </div>
          ) : (
            <div className="space-y-2">
              {backups.map((b) => (
                <div
                  key={b.backup_id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-zinc-800 bg-zinc-950/60"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-medium text-zinc-100 flex items-center gap-2">
                      <span className="font-mono text-[11px] text-indigo-400">#{b.backup_id}</span>
                      <span>{b.label}</span>
                    </div>
                    <div className="text-[11px] text-zinc-500 font-mono">
                      {new Date(b.created_at).toLocaleString()} ·{' '}
                      {b.resume_profile?.experience?.length ?? 0} {isRu ? 'ролей' : 'roles'} ·{' '}
                      {b.resume_profile?.skills?.length ?? 0} {isRu ? 'навыков' : 'skills'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectCompare(b)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 cursor-pointer"
                    >
                      <GitCompare className="w-3.5 h-3.5 text-indigo-400" />
                      {isRu ? 'Сравнить' : 'Compare'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRestoreBackup(b.backup_id)}
                      disabled={restoringId === b.backup_id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 disabled:opacity-50 cursor-pointer"
                    >
                      {restoringId === b.backup_id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      {isRu ? 'Восстановить' : 'Restore'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
