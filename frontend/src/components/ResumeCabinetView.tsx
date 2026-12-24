import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  FileDown,
  FileUp,
  GitCompare,
  History,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { api } from '@/api/client'
import type {
  AtsPreflightCheckResponse,
  CertificationItem,
  CvPdfAnalysisResponse,
  CvSkillDiffItem,
  EducationItem,
  ExperienceItem,
  LanguageItem,
  PdfExportOptions,
  ProjectItem,
  ResumeProfile,
  ResumeProfileBackupItem,
} from '@/api/types'
import { cn } from '@/lib/utils'
import { useI18n } from '@/i18n'

interface ResumeCabinetViewProps {
  onToast: (msg: string) => void
}

const DEFAULT_EXPORT_OPTIONS: PdfExportOptions = {
  include_summary: true,
  include_experience_tech_stack: true,
  include_company_description: true,
  include_skills: true,
  group_skills_by_category: false,
  include_projects: true,
  include_languages: true,
  include_education: true,
  include_certifications: true,
}

const EMPTY_PROFILE: ResumeProfile = {
  personal: {
    full_name: '',
    position: '',
    location: '',
    relocation_note: '',
    email: '',
    phone: '',
    telegram: '',
    linkedin: '',
    github: '',
    portfolio: '',
  },
  summary: {
    headline: '',
    text: '',
  },
  skills: [],
  experience: [],
  projects: [],
  education: [],
  certifications: [],
  languages: [],
  export_options: { ...DEFAULT_EXPORT_OPTIONS },
}

function makeId() {
  return Math.random().toString(36).slice(2, 11)
}

function TagInput({
  tags,
  onChange,
  placeholder,
}: {
  tags: string[]
  onChange: (next: string[]) => void
  placeholder: string
}) {
  const [draft, setDraft] = useState('')

  const addDraft = () => {
    const parts = draft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!parts.length) return
    const existingLower = new Set(tags.map((t) => t.toLowerCase()))
    const merged = [...tags]
    for (const p of parts) {
      if (!existingLower.has(p.toLowerCase())) {
        merged.push(p)
        existingLower.add(p.toLowerCase())
      }
    }
    onChange(merged)
    setDraft('')
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {tags.map((tag, idx) => (
          <span
            key={`${tag}-${idx}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700 text-xs text-zinc-200"
          >
            {tag}
            <button
              type="button"
              onClick={() => onChange(tags.filter((_, i) => i !== idx))}
              className="text-zinc-500 hover:text-rose-400 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-1.5">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addDraft()
            }
          }}
          placeholder={placeholder}
          className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          type="button"
          onClick={addDraft}
          className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 border border-zinc-700 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

export function ResumeCabinetView({ onToast }: ResumeCabinetViewProps) {
  const { lang, t } = useI18n()
  const isRu = lang === 'ru'
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['candidate-profile'],
    queryFn: () => api.getCandidateProfile(),
  })

  const [profile, setProfile] = useState<ResumeProfile>(EMPTY_PROFILE)
  const [syncCvText, setSyncCvText] = useState(false)
  const [saving, setSaving] = useState(false)
  const [syncingMarkdown, setSyncingMarkdown] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [checkingAts, setCheckingAts] = useState(false)
  const [atsCheck, setAtsCheck] = useState<AtsPreflightCheckResponse | null>(null)

  // Raw ATS text preview modal
  const [previewingText, setPreviewingText] = useState(false)
  const [previewModal, setPreviewModal] = useState<{ raw_text: string; pdf_size_bytes: number } | null>(null)

  // Skills sync diff modal
  const [loadingDiff, setLoadingDiff] = useState(false)
  const [diffModal, setDiffModal] = useState<{
    skills_diff: CvSkillDiffItem[]
    available_categories: Array<{ category_id: string; title: string }>
  } | null>(null)
  const [selectedSkillIds, setSelectedSkillIds] = useState<Set<string>>(new Set())
  const [rescoreOnSync, setRescoreOnSync] = useState(false)
  const [applyingSync, setApplyingSync] = useState(false)

  // PDF upload + AI analysis diff modal
  const [analyzingPdf, setAnalyzingPdf] = useState(false)
  const [pdfAnalysis, setPdfAnalysis] = useState<CvPdfAnalysisResponse | null>(null)
  const [pdfSelectedSkillIds, setPdfSelectedSkillIds] = useState<Set<string>>(new Set())
  const [editedStructuredCv, setEditedStructuredCv] = useState('')
  const [pdfDiffTab, setPdfDiffTab] = useState<'skills' | 'cabinet' | 'text'>('skills')
  const [optUpdateSkills, setOptUpdateSkills] = useState(true)
  const [optUpdateCabinet, setOptUpdateCabinet] = useState(true)
  const [applyingCv, setApplyingCv] = useState(false)

  // Versions / Backups modal state
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [snapshotLabel, setSnapshotLabel] = useState('')
  const [savingSnapshot, setSavingSnapshot] = useState(false)
  const [restoringId, setRestoringId] = useState<number | null>(null)
  const [compareBackup, setCompareBackup] = useState<ResumeProfileBackupItem | null>(null)

  const backupsQuery = useQuery({
    queryKey: ['resume-backups'],
    queryFn: () => api.listResumeBackups(),
  })

  const applyPdfQuery = useQuery({
    queryKey: ['apply-pdf-info'],
    queryFn: () => api.getApplyPdfInfo(),
  })
  const [uploadingApplyPdf, setUploadingApplyPdf] = useState(false)

  const handleQuickApplyPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingApplyPdf(true)
    try {
      const info = await api.uploadApplyPdf(file)
      applyPdfQuery.refetch()
      qc.invalidateQueries({ queryKey: ['auto-apply-status'] })
      onToast(
        isRu
          ? `PDF для Auto-Apply сохранён: ${info.filename}`
          : `Auto-Apply PDF saved: ${info.filename}`
      )
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err))
    } finally {
      setUploadingApplyPdf(false)
    }
  }

  // Collapsible sections
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    personal: true,
    summary: true,
    experience: true,
    skills: true,
    projects: false,
    education: false,
    certifications: false,
    languages: false,
  })

  const toggleSection = (key: string) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))

  useEffect(() => {
    if (!data?.resume_profile) return
    const rp = data.resume_profile
    setProfile({
      personal: { ...EMPTY_PROFILE.personal, ...(rp.personal || {}) },
      summary: { ...EMPTY_PROFILE.summary, ...(rp.summary || {}) },
      skills: Array.isArray(rp.skills) ? rp.skills : [],
      experience: Array.isArray(rp.experience) ? rp.experience : [],
      projects: Array.isArray(rp.projects) ? rp.projects : [],
      education: Array.isArray(rp.education) ? rp.education : [],
      certifications: Array.isArray(rp.certifications) ? rp.certifications : [],
      languages: Array.isArray(rp.languages) ? rp.languages : [],
      export_options: { ...DEFAULT_EXPORT_OPTIONS, ...(rp.export_options || {}) },
    })
  }, [data])

  const runAtsCheck = async (target: ResumeProfile = profile) => {
    setCheckingAts(true)
    try {
      const res = await api.checkResumeAts(target, target.export_options)
      setAtsCheck(res)
    } catch (e) {
      onToast(isRu ? `Ошибка проверки ATS: ${String(e)}` : `ATS check error: ${String(e)}`)
    } finally {
      setCheckingAts(false)
    }
  }

  useEffect(() => {
    if (data?.resume_profile && !atsCheck) {
      void runAtsCheck({
        ...EMPTY_PROFILE,
        ...data.resume_profile,
        export_options: {
          ...DEFAULT_EXPORT_OPTIONS,
          ...(data.resume_profile.export_options || {}),
        },
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.resume_profile])

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await api.saveResumeProfile({
        resume_profile: profile,
        sync_cv_text: syncCvText,
      })
      if (res.ats_check) setAtsCheck(res.ats_check)
      qc.invalidateQueries({ queryKey: ['candidate-profile'] })
      onToast(isRu ? 'Профиль резюме сохранён' : 'Resume profile saved')
    } catch (e) {
      onToast(isRu ? `Ошибка сохранения: ${String(e)}` : `Save error: ${String(e)}`)
    } finally {
      setSaving(false)
    }
  }

  const handleSyncMarkdownToProfile = async () => {
    setSyncingMarkdown(true)
    try {
      const res = await api.saveResumeProfile({
        resume_profile: profile,
        sync_cv_text: true,
      })
      if (res.ats_check) setAtsCheck(res.ats_check)
      qc.invalidateQueries({ queryKey: ['candidate-profile'] })
      onToast(
        isRu
          ? 'Markdown CV в разделе «Профиль и CV» обновлён для LLM-скоринга'
          : 'Profile & CV Markdown updated for LLM scoring'
      )
    } catch (e) {
      onToast(isRu ? `Ошибка обновления Markdown: ${String(e)}` : `Markdown sync error: ${String(e)}`)
    } finally {
      setSyncingMarkdown(false)
    }
  }

  const handleExportPdf = async () => {
    setExportingPdf(true)
    try {
      const { blob, filename } = await api.exportResumePdf(profile, profile.export_options)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
      onToast(isRu ? `PDF экспортирован: ${filename}` : `Exported PDF: ${filename}`)
    } catch (e) {
      onToast(isRu ? `Ошибка экспорта PDF: ${String(e)}` : `PDF export error: ${String(e)}`)
    } finally {
      setExportingPdf(false)
    }
  }

  const handlePreviewAtsText = async () => {
    setPreviewingText(true)
    try {
      const res = await api.previewResumeAtsText(profile, profile.export_options)
      setPreviewModal(res)
    } catch (e) {
      onToast(isRu ? `Ошибка предпросмотра: ${String(e)}` : `Preview error: ${String(e)}`)
    } finally {
      setPreviewingText(false)
    }
  }

  const handleOpenSkillsSync = async () => {
    setLoadingDiff(true)
    try {
      const res = await api.getResumeSkillsDiff(profile)
      setDiffModal({
        skills_diff: res.skills_diff,
        available_categories: res.available_categories,
      })
      setSelectedSkillIds(
        new Set(
          res.skills_diff
            .filter((s) => s.status !== 'unchanged')
            .map((s) => s.skill_id)
        )
      )
    } catch (e) {
      onToast(isRu ? `Ошибка расчёта навыков: ${String(e)}` : `Skills diff error: ${String(e)}`)
    } finally {
      setLoadingDiff(false)
    }
  }

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setAnalyzingPdf(true)
    try {
      const res = await api.uploadCvPdf(file)
      setPdfAnalysis(res)
      setEditedStructuredCv(res.structured_cv || '')
      setPdfSelectedSkillIds(
        new Set(
          res.skills_diff
            .filter((s) => s.status !== 'unchanged')
            .map((s) => s.skill_id)
        )
      )
      setPdfDiffTab('skills')
      setOptUpdateCabinet(Boolean(res.resume_profile))
    } catch (err) {
      onToast(t('profile.toast.pdfError', { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setAnalyzingPdf(false)
    }
  }

  const handleApplyPdfAnalysis = async () => {
    if (!pdfAnalysis) return
    setApplyingCv(true)
    try {
      const skillsToApply = pdfAnalysis.skills_diff
        .filter((s) => pdfSelectedSkillIds.has(s.skill_id))
        .map((s) => ({
          ...s,
          years_experience: s.new_years ?? s.years_experience ?? 0,
          weight_points: s.new_points ?? s.weight_points ?? null,
        }))
      const res = await api.applyCvAnalysis({
        update_cv_text: false,
        structured_cv: editedStructuredCv,
        update_profile_text: false,
        candidate_summary: pdfAnalysis.candidate_summary || '',
        apply_skills: optUpdateSkills,
        skills_to_apply: skillsToApply,
        rescore_jobs: false,
        update_resume_cabinet: optUpdateCabinet && Boolean(pdfAnalysis.resume_profile),
        resume_profile: pdfAnalysis.resume_profile ?? null,
        backup_label: `Auto-backup before PDF: ${pdfAnalysis.filename}`,
      })
      qc.invalidateQueries({ queryKey: ['candidate-profile'] })
      qc.invalidateQueries({ queryKey: ['resume-backups'] })
      qc.invalidateQueries({ queryKey: ['skills-matrix'] })
      qc.invalidateQueries({ queryKey: ['jobs'] })
      onToast(
        res.rescored
          ? t('profile.toast.appliedWithRescore', {
              skills: res.skills_applied,
              rescored: res.rescored,
            })
          : t('profile.toast.applied', { skills: res.skills_applied })
      )
      setPdfAnalysis(null)
    } catch (e) {
      onToast(t('profile.toast.applyError', { error: e instanceof Error ? e.message : String(e) }))
    } finally {
      setApplyingCv(false)
    }
  }

  const handleCreateSnapshot = async () => {
    setSavingSnapshot(true)
    try {
      await api.createResumeBackup(
        snapshotLabel.trim() || (isRu ? 'Ручной снимок' : 'Manual snapshot'),
        profile
      )
      setSnapshotLabel('')
      qc.invalidateQueries({ queryKey: ['resume-backups'] })
      onToast(isRu ? 'Версия резюме сохранена' : 'Resume snapshot saved')
    } catch (e) {
      onToast(isRu ? `Ошибка сохранения версии: ${String(e)}` : `Snapshot error: ${String(e)}`)
    } finally {
      setSavingSnapshot(false)
    }
  }

  const handleRestoreBackup = async (backupId: number) => {
    setRestoringId(backupId)
    try {
      const res = await api.restoreResumeBackup(backupId)
      if (res.ats_check) setAtsCheck(res.ats_check)
      qc.invalidateQueries({ queryKey: ['candidate-profile'] })
      qc.invalidateQueries({ queryKey: ['resume-backups'] })
      setCompareBackup(null)
      setVersionsOpen(false)
      onToast(
        isRu
          ? `Восстановлена версия #${backupId} (текущая сохранена в бэкап)`
          : `Restored version #${backupId} (previous state backed up)`
      )
    } catch (e) {
      onToast(isRu ? `Ошибка восстановления: ${String(e)}` : `Restore error: ${String(e)}`)
    } finally {
      setRestoringId(null)
    }
  }

  const handleApplySkillsSync = async () => {
    if (!diffModal) return
    setApplyingSync(true)
    try {
      const skillsToApply = diffModal.skills_diff
        .filter((s) => selectedSkillIds.has(s.skill_id))
        .map((s) => ({
          ...s,
          years_experience: s.new_years ?? s.years_experience ?? 0,
          weight_points: null,
        }))
      const res = await api.applyCvAnalysis({
        update_cv_text: false,
        structured_cv: '',
        update_profile_text: false,
        candidate_summary: '',
        apply_skills: true,
        skills_to_apply: skillsToApply,
        rescore_jobs: rescoreOnSync,
      })
      qc.invalidateQueries({ queryKey: ['skills-matrix'] })
      qc.invalidateQueries({ queryKey: ['jobs'] })
      setDiffModal(null)
      onToast(
        isRu
          ? `Обновлено навыков: ${res.skills_applied}${res.rescored ? `, пересчитано вакансий: ${res.rescored}` : ''}`
          : `Updated skills: ${res.skills_applied}${res.rescored ? `, rescored jobs: ${res.rescored}` : ''}`
      )
    } catch (e) {
      onToast(isRu ? `Ошибка синхронизации: ${String(e)}` : `Sync error: ${String(e)}`)
    } finally {
      setApplyingSync(false)
    }
  }

  const pullSkillsFromExperience = () => {
    const existingLower = new Set(profile.skills.map((s) => s.toLowerCase()))
    const merged = [...profile.skills]
    let added = 0
    for (const exp of profile.experience) {
      for (const tech of exp.tech_stack) {
        const clean = tech.trim()
        if (clean && !existingLower.has(clean.toLowerCase())) {
          merged.push(clean)
          existingLower.add(clean.toLowerCase())
          added++
        }
      }
    }
    setProfile((prev) => ({ ...prev, skills: merged }))
    onToast(
      isRu
        ? `Добавлено навыков из опыта: ${added}`
        : `Added ${added} skills from experience`
    )
  }

  // Experience helpers
  const updateExp = (idx: number, patch: Partial<ExperienceItem>) => {
    setProfile((prev) => {
      const next = [...prev.experience]
      next[idx] = { ...next[idx], ...patch }
      return { ...prev, experience: next }
    })
  }

  const moveExp = (idx: number, dir: -1 | 1) => {
    setProfile((prev) => {
      const target = idx + dir
      if (target < 0 || target >= prev.experience.length) return prev
      const next = [...prev.experience]
      const [item] = next.splice(idx, 1)
      next.splice(target, 0, item)
      return { ...prev, experience: next }
    })
  }

  const addExperience = () => {
    const item: ExperienceItem = {
      id: makeId(),
      role: '',
      company: '',
      company_description: '',
      company_url: '',
      employment_type: 'Full-time',
      location: 'Remote',
      start_date: '',
      end_date: '',
      is_current: false,
      intro: '',
      bullets: [''],
      tech_stack: [],
    }
    setProfile((prev) => ({ ...prev, experience: [item, ...prev.experience] }))
    setOpenSections((prev) => ({ ...prev, experience: true }))
  }

  const addProject = () => {
    const item: ProjectItem = {
      id: makeId(),
      name: '',
      url: '',
      description: '',
      tech_stack: [],
    }
    setProfile((prev) => ({ ...prev, projects: [...prev.projects, item] }))
  }

  const addEducation = () => {
    const item: EducationItem = {
      id: makeId(),
      degree: '',
      institution: '',
      location: '',
      start_year: '',
      end_year: '',
    }
    setProfile((prev) => ({ ...prev, education: [...prev.education, item] }))
  }

  const addCert = () => {
    const item: CertificationItem = {
      id: makeId(),
      name: '',
      date_range: '',
      url: '',
    }
    setProfile((prev) => ({ ...prev, certifications: [...prev.certifications, item] }))
  }

  const addLang = () => {
    const item: LanguageItem = {
      id: makeId(),
      language: '',
      level: '',
    }
    setProfile((prev) => ({ ...prev, languages: [...prev.languages, item] }))
  }

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center text-zinc-400 text-sm gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        {isRu ? 'Загрузка кабинета резюме...' : 'Loading Resume Cabinet...'}
      </div>
    )
  }

  const exportCheckboxes: Array<{ key: keyof PdfExportOptions; labelRu: string; labelEn: string; highlight?: boolean }> = [
    {
      key: 'include_experience_tech_stack',
      labelRu: 'Tech Stack под каждым местом работы',
      labelEn: 'Tech Stack under each Experience',
      highlight: true,
    },
    { key: 'include_summary', labelRu: 'Секция Summary', labelEn: 'Summary section' },
    { key: 'include_company_description', labelRu: 'Описание компаний', labelEn: 'Company descriptions' },
    { key: 'include_skills', labelRu: 'Общий блок Skills', labelEn: 'General Skills section' },
    {
      key: 'group_skills_by_category',
      labelRu: 'Группировать общие Skills по категориям',
      labelEn: 'Group Summary Skills by Categories',
    },
    { key: 'include_projects', labelRu: 'Секция Projects', labelEn: 'Projects section' },
    { key: 'include_languages', labelRu: 'Языки (Languages)', labelEn: 'Languages' },
    { key: 'include_education', labelRu: 'Образование (Education)', labelEn: 'Education' },
    { key: 'include_certifications', labelRu: 'Курсы и сертификаты', labelEn: 'Courses & Certificates' },
  ]

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-zinc-950">
      {/* Header */}
      <div className="shrink-0 px-6 py-4 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 bg-zinc-950/90">
        <div>
          <h1 className="text-base font-semibold text-zinc-100">
            {isRu ? 'Кабинет резюме и ATS PDF' : 'Resume Cabinet & ATS PDF'}
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            {isRu
              ? 'Единый профиль опыта и технологий: авторасчёт лет по навыкам и чистый одноколоночный PDF для ATS'
              : 'Single source of truth for experience & tech stacks: deterministic skill years + ATS-safe PDF export'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 transition cursor-pointer">
            <FileUp className="w-3.5 h-3.5" />
            {t('profile.uploadPdf')}
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={handlePdfUpload}
              className="hidden"
            />
          </label>

          <label
            title={
              isRu
                ? 'Этот PDF-файл автоматически прикрепляется при Auto-Apply (обновляется и при обычной загрузке PDF-резюме)'
                : 'This PDF file is automatically attached on Auto-Apply (also updated when you upload a PDF resume)'
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-violet-600/20 hover:bg-violet-600/30 text-violet-200 border border-violet-500/40 transition cursor-pointer"
          >
            {uploadingApplyPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileUp className="w-3.5 h-3.5 text-violet-300" />
            )}
            <span className="max-w-[180px] truncate">
              {applyPdfQuery.data?.exists
                ? `Auto-Apply: ${applyPdfQuery.data.filename}`
                : isRu
                  ? 'PDF для Auto-Apply'
                  : 'Auto-Apply PDF'}
            </span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleQuickApplyPdfUpload}
              disabled={uploadingApplyPdf}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => setVersionsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 transition cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-indigo-400" />
            {isRu ? 'Версии' : 'Versions'}
            {(backupsQuery.data?.backups?.length ?? 0) > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-[10px] font-mono text-zinc-300">
                {backupsQuery.data?.backups.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleOpenSkillsSync}
            disabled={loadingDiff}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 transition cursor-pointer disabled:opacity-50"
          >
            {loadingDiff ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />}
            {isRu ? 'Синхронизировать навыки' : 'Sync Skills Matrix'}
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer disabled:opacity-50"
          >
            {exportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
            {isRu ? 'Экспорт ATS PDF' : 'Export ATS PDF'}
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {isRu ? 'Сохранить' : 'Save'}
          </button>
        </div>
      </div>

      {/* Content 2-column grid */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Structured Cabinet Editor */}
          <div className="lg:col-span-8 space-y-4">
            {/* 1. Personal & Contacts */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSection('personal')}
                className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-zinc-900 transition cursor-pointer"
              >
                <span className="text-sm font-semibold text-zinc-100">
                  {isRu ? '1. Личные данные и контакты' : '1. Personal Info & Contacts'}
                </span>
                {openSections.personal ? <ChevronDown className="w-4 h-4 text-zinc-400" /> : <ChevronRight className="w-4 h-4 text-zinc-400" />}
              </button>
              {openSections.personal && (
                <div className="p-4 pt-1 border-t border-zinc-800/70 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      ['full_name', isRu ? 'Имя и фамилия' : 'Full Name', 'Vladislav Iarygin'],
                      ['position', isRu ? 'Должность / Заголовок' : 'Position / Title', 'AI Agentic and Software Engineer'],
                      ['location', isRu ? 'Локация' : 'Location', 'Tbilisi, Georgia'],
                      ['relocation_note', isRu ? 'Релокация' : 'Relocation Note', 'open to relocation'],
                      ['email', 'Email', 'vladlerkin@gmail.com'],
                      ['phone', isRu ? 'Телефон / WhatsApp' : 'Phone / WhatsApp', '+995 598 147 619'],
                      ['telegram', 'Telegram', '@domfindus'],
                      ['linkedin', 'LinkedIn', 'https://www.linkedin.com/in/...'],
                      ['github', 'GitHub', 'https://github.com/...'],
                      ['portfolio', isRu ? 'Портфолио / Сайт' : 'Portfolio / Website', 'https://...'],
                    ] as const
                  ).map(([field, label, placeholder]) => (
                    <label key={field} className="block space-y-1">
                      <span className="text-[11px] font-medium text-zinc-400">{label}</span>
                      <input
                        type="text"
                        value={profile.personal[field]}
                        onChange={(e) =>
                          setProfile((prev) => ({
                            ...prev,
                            personal: { ...prev.personal, [field]: e.target.value },
                          }))
                        }
                        placeholder={placeholder}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                      />
                    </label>
                  ))}
                </div>
              )}
            </section>

            {/* 2. Summary */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSection('summary')}
                className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-zinc-900 transition cursor-pointer"
              >
                <span className="text-sm font-semibold text-zinc-100">
                  {isRu ? '2. О себе (Summary)' : '2. Summary'}
                </span>
                {openSections.summary ? <ChevronDown className="w-4 h-4 text-zinc-400" /> : <ChevronRight className="w-4 h-4 text-zinc-400" />}
              </button>
              {openSections.summary && (
                <div className="p-4 pt-2 border-t border-zinc-800/70 space-y-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-zinc-400">
                      {isRu ? 'Подзаголовок (Headline)' : 'Headline'}
                    </span>
                    <input
                      type="text"
                      value={profile.summary.headline}
                      onChange={(e) =>
                        setProfile((prev) => ({
                          ...prev,
                          summary: { ...prev.summary, headline: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-zinc-400">
                      {isRu ? 'Описание' : 'Summary Text'}
                    </span>
                    <textarea
                      rows={4}
                      value={profile.summary.text}
                      onChange={(e) =>
                        setProfile((prev) => ({
                          ...prev,
                          summary: { ...prev.summary, text: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                    />
                  </label>
                </div>
              )}
            </section>

            {/* 3. Work Experience */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between hover:bg-zinc-900 transition">
                <button
                  type="button"
                  onClick={() => toggleSection('experience')}
                  className="flex-1 flex items-center gap-2 text-left cursor-pointer"
                >
                  {openSections.experience ? <ChevronDown className="w-4 h-4 text-zinc-400" /> : <ChevronRight className="w-4 h-4 text-zinc-400" />}
                  <span className="text-sm font-semibold text-zinc-100">
                    {isRu ? `3. Опыт работы (${profile.experience.length})` : `3. Work Experience (${profile.experience.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={addExperience}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isRu ? 'Добавить опыт' : 'Add Role'}
                </button>
              </div>
              {openSections.experience && (
                <div className="p-4 pt-2 border-t border-zinc-800/70 space-y-4">
                  {profile.experience.map((exp, idx) => (
                    <div
                      key={exp.id || idx}
                      className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-indigo-300">
                          #{idx + 1} {exp.role || (isRu ? 'Новая позиция' : 'New Role')} {exp.company ? `— ${exp.company}` : ''}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveExp(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveExp(idx, 1)}
                            disabled={idx === profile.experience.length - 1}
                            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setProfile((prev) => ({
                                ...prev,
                                experience: prev.experience.filter((_, i) => i !== idx),
                              }))
                            }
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
                          onChange={(e) => updateExp(idx, { role: e.target.value })}
                          placeholder={isRu ? 'Должность' : 'Role / Title'}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                        />
                        <input
                          type="text"
                          value={exp.company}
                          onChange={(e) => updateExp(idx, { company: e.target.value })}
                          placeholder={isRu ? 'Компания' : 'Company'}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                        />
                        <input
                          type="text"
                          value={exp.employment_type}
                          onChange={(e) => updateExp(idx, { employment_type: e.target.value })}
                          placeholder={isRu ? 'Тип занятости (Full-time)' : 'Employment type (Full-time)'}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                        />
                        <input
                          type="text"
                          value={exp.location}
                          onChange={(e) => updateExp(idx, { location: e.target.value })}
                          placeholder={isRu ? 'Локация / Remote' : 'Location / Remote'}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                        <label className="block space-y-1">
                          <span className="text-[10px] text-zinc-500">{isRu ? 'Начало (YYYY-MM)' : 'Start (YYYY-MM)'}</span>
                          <input
                            type="text"
                            value={exp.start_date}
                            onChange={(e) => updateExp(idx, { start_date: e.target.value })}
                            placeholder="2023-01"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-indigo-500"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] text-zinc-500">{isRu ? 'Окончание (YYYY-MM)' : 'End (YYYY-MM)'}</span>
                          <input
                            type="text"
                            value={exp.end_date}
                            disabled={exp.is_current}
                            onChange={(e) => updateExp(idx, { end_date: e.target.value })}
                            placeholder={exp.is_current ? 'Present' : '2025-12'}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 disabled:opacity-40 focus:outline-none focus:border-indigo-500"
                          />
                        </label>
                        <label className="inline-flex items-center gap-2 pt-4 text-xs text-zinc-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={exp.is_current}
                            onChange={(e) =>
                              updateExp(idx, {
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
                        onChange={(e) => updateExp(idx, { company_description: e.target.value })}
                        placeholder={isRu ? 'Краткое описание компании (опционально)' : 'Short company description (optional)'}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
                      />

                      {/* Bullets */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-medium text-zinc-400">
                            {isRu ? 'Достижения и задачи (буллиты)' : 'Achievements & Responsibilities (bullets)'}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateExp(idx, { bullets: [...exp.bullets, ''] })}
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
                                updateExp(idx, { bullets: nextBullets })
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateExp(idx, {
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
                          onChange={(next) => updateExp(idx, { tech_stack: next })}
                          placeholder={isRu ? 'Добавить технологии через запятую и Enter...' : 'Add skills (comma-separated) + Enter...'}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 4. Skills */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between hover:bg-zinc-900 transition">
                <button
                  type="button"
                  onClick={() => toggleSection('skills')}
                  className="flex-1 flex items-center gap-2 text-left cursor-pointer"
                >
                  {openSections.skills ? <ChevronDown className="w-4 h-4 text-zinc-400" /> : <ChevronRight className="w-4 h-4 text-zinc-400" />}
                  <span className="text-sm font-semibold text-zinc-100">
                    {isRu ? `4. Общий список навыков (${profile.skills.length})` : `4. General Skills (${profile.skills.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={pullSkillsFromExperience}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-medium cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {isRu ? 'Собрать из опыта' : 'Pull from Experience'}
                </button>
              </div>
              {openSections.skills && (
                <div className="p-4 pt-2 border-t border-zinc-800/70">
                  <TagInput
                    tags={profile.skills}
                    onChange={(next) => setProfile((prev) => ({ ...prev, skills: next }))}
                    placeholder={isRu ? 'Добавить навыки через запятую и Enter...' : 'Add skills (comma-separated) + Enter...'}
                  />
                </div>
              )}
            </section>

            {/* 5. Projects */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between hover:bg-zinc-900 transition">
                <button
                  type="button"
                  onClick={() => toggleSection('projects')}
                  className="flex-1 flex items-center gap-2 text-left cursor-pointer"
                >
                  {openSections.projects ? <ChevronDown className="w-4 h-4 text-zinc-400" /> : <ChevronRight className="w-4 h-4 text-zinc-400" />}
                  <span className="text-sm font-semibold text-zinc-100">
                    {isRu ? `5. Проекты (${profile.projects.length})` : `5. Projects (${profile.projects.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addProject()
                    setOpenSections((p) => ({ ...p, projects: true }))
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {isRu ? 'Добавить' : 'Add'}
                </button>
              </div>
              {openSections.projects && (
                <div className="p-4 pt-2 border-t border-zinc-800/70 space-y-3">
                  {profile.projects.map((proj, idx) => (
                    <div key={proj.id || idx} className="p-3 rounded-lg border border-zinc-800 bg-zinc-950/60 space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={proj.name}
                          onChange={(e) => {
                            const next = [...profile.projects]
                            next[idx] = { ...next[idx], name: e.target.value }
                            setProfile((p) => ({ ...p, projects: next }))
                          }}
                          placeholder={isRu ? 'Название проекта' : 'Project name'}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
                        />
                        <input
                          type="text"
                          value={proj.url}
                          onChange={(e) => {
                            const next = [...profile.projects]
                            next[idx] = { ...next[idx], url: e.target.value }
                            setProfile((p) => ({ ...p, projects: next }))
                          }}
                          placeholder="https://..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({
                              ...p,
                              projects: p.projects.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={proj.description}
                        onChange={(e) => {
                          const next = [...profile.projects]
                          next[idx] = { ...next[idx], description: e.target.value }
                          setProfile((p) => ({ ...p, projects: next }))
                        }}
                        placeholder={isRu ? 'Описание проекта' : 'Project description'}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 6. Education */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between hover:bg-zinc-900 transition">
                <button
                  type="button"
                  onClick={() => toggleSection('education')}
                  className="flex-1 flex items-center gap-2 text-left cursor-pointer"
                >
                  {openSections.education ? <ChevronDown className="w-4 h-4 text-zinc-400" /> : <ChevronRight className="w-4 h-4 text-zinc-400" />}
                  <span className="text-sm font-semibold text-zinc-100">
                    {isRu ? `6. Образование (${profile.education.length})` : `6. Education (${profile.education.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addEducation()
                    setOpenSections((p) => ({ ...p, education: true }))
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {isRu ? 'Добавить' : 'Add'}
                </button>
              </div>
              {openSections.education && (
                <div className="p-4 pt-2 border-t border-zinc-800/70 space-y-3">
                  {profile.education.map((edu, idx) => (
                    <div key={edu.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={edu.degree}
                        onChange={(e) => {
                          const next = [...profile.education]
                          next[idx] = { ...next[idx], degree: e.target.value }
                          setProfile((p) => ({ ...p, education: next }))
                        }}
                        placeholder={isRu ? 'Специальность' : 'Degree / Major'}
                        className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                      />
                      <input
                        type="text"
                        value={edu.institution}
                        onChange={(e) => {
                          const next = [...profile.education]
                          next[idx] = { ...next[idx], institution: e.target.value }
                          setProfile((p) => ({ ...p, education: next }))
                        }}
                        placeholder={isRu ? 'Учебное заведение' : 'Institution'}
                        className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                      />
                      <input
                        type="text"
                        value={edu.start_year}
                        onChange={(e) => {
                          const next = [...profile.education]
                          next[idx] = { ...next[idx], start_year: e.target.value }
                          setProfile((p) => ({ ...p, education: next }))
                        }}
                        placeholder="1994"
                        className="sm:col-span-1 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100"
                      />
                      <input
                        type="text"
                        value={edu.end_year}
                        onChange={(e) => {
                          const next = [...profile.education]
                          next[idx] = { ...next[idx], end_year: e.target.value }
                          setProfile((p) => ({ ...p, education: next }))
                        }}
                        placeholder="2000"
                        className="sm:col-span-2 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({
                            ...p,
                            education: p.education.filter((_, i) => i !== idx),
                          }))
                        }
                        className="sm:col-span-1 p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 7. Certifications */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between hover:bg-zinc-900 transition">
                <button
                  type="button"
                  onClick={() => toggleSection('certifications')}
                  className="flex-1 flex items-center gap-2 text-left cursor-pointer"
                >
                  {openSections.certifications ? <ChevronDown className="w-4 h-4 text-zinc-400" /> : <ChevronRight className="w-4 h-4 text-zinc-400" />}
                  <span className="text-sm font-semibold text-zinc-100">
                    {isRu ? `7. Курсы и сертификаты (${profile.certifications.length})` : `7. Courses & Certificates (${profile.certifications.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addCert()
                    setOpenSections((p) => ({ ...p, certifications: true }))
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {isRu ? 'Добавить' : 'Add'}
                </button>
              </div>
              {openSections.certifications && (
                <div className="p-4 pt-2 border-t border-zinc-800/70 space-y-2.5">
                  {profile.certifications.map((cert, idx) => (
                    <div key={cert.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={cert.name}
                        onChange={(e) => {
                          const next = [...profile.certifications]
                          next[idx] = { ...next[idx], name: e.target.value }
                          setProfile((p) => ({ ...p, certifications: next }))
                        }}
                        placeholder={isRu ? 'Название сертификата' : 'Certificate name'}
                        className="sm:col-span-5 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                      />
                      <input
                        type="text"
                        value={cert.date_range}
                        onChange={(e) => {
                          const next = [...profile.certifications]
                          next[idx] = { ...next[idx], date_range: e.target.value }
                          setProfile((p) => ({ ...p, certifications: next }))
                        }}
                        placeholder="Mar 2026"
                        className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                      />
                      <input
                        type="text"
                        value={cert.url}
                        onChange={(e) => {
                          const next = [...profile.certifications]
                          next[idx] = { ...next[idx], url: e.target.value }
                          setProfile((p) => ({ ...p, certifications: next }))
                        }}
                        placeholder="https://..."
                        className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({
                            ...p,
                            certifications: p.certifications.filter((_, i) => i !== idx),
                          }))
                        }
                        className="sm:col-span-1 p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 8. Languages */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between hover:bg-zinc-900 transition">
                <button
                  type="button"
                  onClick={() => toggleSection('languages')}
                  className="flex-1 flex items-center gap-2 text-left cursor-pointer"
                >
                  {openSections.languages ? <ChevronDown className="w-4 h-4 text-zinc-400" /> : <ChevronRight className="w-4 h-4 text-zinc-400" />}
                  <span className="text-sm font-semibold text-zinc-100">
                    {isRu ? `8. Языки (${profile.languages.length})` : `8. Languages (${profile.languages.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addLang()
                    setOpenSections((p) => ({ ...p, languages: true }))
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {isRu ? 'Добавить' : 'Add'}
                </button>
              </div>
              {openSections.languages && (
                <div className="p-4 pt-2 border-t border-zinc-800/70 space-y-2">
                  {profile.languages.map((l, idx) => (
                    <div key={l.id || idx} className="flex gap-2 items-center">
                      <input
                        type="text"
                        value={l.language}
                        onChange={(e) => {
                          const next = [...profile.languages]
                          next[idx] = { ...next[idx], language: e.target.value }
                          setProfile((p) => ({ ...p, languages: next }))
                        }}
                        placeholder="English"
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                      />
                      <input
                        type="text"
                        value={l.level}
                        onChange={(e) => {
                          const next = [...profile.languages]
                          next[idx] = { ...next[idx], level: e.target.value }
                          setProfile((p) => ({ ...p, languages: next }))
                        }}
                        placeholder="B2 (Intermediate)"
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({
                            ...p,
                            languages: p.languages.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right: Sticky ATS Export & Pre-Flight Check Panel */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-0">
            {/* PDF Export Options */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-100">
                  {isRu ? 'Настройки ATS PDF' : 'ATS PDF Export Options'}
                </h2>
              </div>

              <div className="space-y-2">
                {exportCheckboxes.map((cb) => (
                  <label
                    key={cb.key}
                    className={cn(
                      'flex items-start gap-2.5 text-xs cursor-pointer p-1.5 rounded-lg transition',
                      cb.highlight ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-200' : 'text-zinc-300 hover:bg-zinc-800/50'
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={profile.export_options[cb.key]}
                      onChange={(e) =>
                        setProfile((prev) => ({
                          ...prev,
                          export_options: {
                            ...prev.export_options,
                            [cb.key]: e.target.checked,
                          },
                        }))
                      }
                      className="mt-0.5 rounded border-zinc-700 bg-zinc-950 text-indigo-500"
                    />
                    <span>{isRu ? cb.labelRu : cb.labelEn}</span>
                  </label>
                ))}
              </div>

              <div className="pt-2 border-t border-zinc-800/80 space-y-2">
                <button
                  type="button"
                  onClick={handleSyncMarkdownToProfile}
                  disabled={syncingMarkdown}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-200 border border-indigo-500/35 transition cursor-pointer disabled:opacity-50"
                >
                  {syncingMarkdown ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-indigo-400" />}
                  {isRu ? 'Обновить Markdown CV для LLM' : 'Update Profile CV Markdown (for LLM)'}
                </button>

                <label className="flex items-start gap-2 text-xs text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncCvText}
                    onChange={(e) => setSyncCvText(e.target.checked)}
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
                  onClick={handlePreviewAtsText}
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
                  onClick={() => runAtsCheck(profile)}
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
                        {isRu
                          ? 'Все ключевые проверки ATS пройдены!'
                          : 'All key ATS checks passed!'}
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
        </div>
      </div>

      {/* Raw ATS Text Preview Modal */}
      {previewModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[85vh] rounded-2xl border border-zinc-800 bg-zinc-900 flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  {isRu ? 'Сырой текст из PDF (как видит ATS)' : 'Raw Extracted PDF Text (ATS View)'}
                </h3>
                <p className="text-[11px] text-zinc-400">
                  PDF: {(previewModal.pdf_size_bytes / 1024).toFixed(1)} KB
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="flex-1 overflow-y-auto p-5 text-xs font-mono text-zinc-200 whitespace-pre-wrap leading-relaxed bg-zinc-950">
              {previewModal.raw_text}
            </pre>
          </div>
        </div>
      )}

      {/* Skills Sync Diff Modal */}
      {diffModal && (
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
                onClick={() => setDiffModal(null)}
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
                        onChange={(e) => {
                          setSelectedSkillIds((prev) => {
                            const next = new Set(prev)
                            if (e.target.checked) next.add(s.skill_id)
                            else next.delete(s.skill_id)
                            return next
                          })
                        }}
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
                        onChange={(e) => {
                          const newCat = e.target.value
                          setDiffModal((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  skills_diff: prev.skills_diff.map((item) =>
                                    item.skill_id === s.skill_id
                                      ? { ...item, category_id: newCat }
                                      : item
                                  ),
                                }
                              : prev
                          )
                        }}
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
                  onChange={(e) => setRescoreOnSync(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950 text-indigo-500"
                />
                {isRu ? 'Пересчитать скоринг всех вакансий сразу' : 'Rescore all vacancies immediately'}
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDiffModal(null)}
                  className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  {isRu ? 'Отмена' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleApplySkillsSync}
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
      )}

      {/* PDF Analyzing Overlay */}
      {analyzingPdf && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-6 rounded-2xl bg-zinc-950 border border-zinc-800 text-center space-y-3 shadow-2xl">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
            <div className="text-sm font-semibold text-zinc-100">
              {t('profile.pdfAnalyzingTitle')}
            </div>
            <p className="text-xs text-zinc-400">
              {t('profile.pdfAnalyzingDesc')}
            </p>
          </div>
        </div>
      )}

      {/* CV PDF Analysis Diff Modal */}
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
                onClick={() => setPdfAnalysis(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-2.5 border-b border-zinc-800/80 flex items-center justify-between">
              <div className="inline-flex p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs">
                <button
                  type="button"
                  onClick={() => setPdfDiffTab('skills')}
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
                    onClick={() => setPdfDiffTab('cabinet')}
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
                  onClick={() => setPdfDiffTab('text')}
                  className={cn(
                    'px-3 py-1 rounded-md cursor-pointer',
                    pdfDiffTab === 'text' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                  )}
                >
                  {t('profile.diff.tabText')}
                </button>
              </div>
              <span className="text-xs text-zinc-400">
                {t('profile.diff.selectedCount')} <strong className="text-zinc-100">{pdfSelectedSkillIds.size}</strong>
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
                              onChange={(e) => {
                                setPdfSelectedSkillIds((prev) => {
                                  const next = new Set(prev)
                                  if (e.target.checked) next.add(s.skill_id)
                                  else next.delete(s.skill_id)
                                  return next
                                })
                              }}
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
                  onChange={(e) => setEditedStructuredCv(e.target.value)}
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
                    onChange={(e) => setOptUpdateSkills(e.target.checked)}
                  />
                  {t('profile.diff.optUpdateSkills')}
                </label>
                {pdfAnalysis.resume_profile && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-emerald-300">
                    <input
                      type="checkbox"
                      checked={optUpdateCabinet}
                      onChange={(e) => setOptUpdateCabinet(e.target.checked)}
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
                  onClick={() => setPdfAnalysis(null)}
                  className="px-4 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleApplyPdfAnalysis}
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
      {/* Versions / Backups & Compare Modal */}
      {versionsOpen && (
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
                onClick={() => {
                  setVersionsOpen(false)
                  setCompareBackup(null)
                }}
                className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Create manual snapshot */}
            <div className="px-5 py-3 border-b border-zinc-800/80 bg-zinc-950/50 flex flex-wrap gap-2 items-center">
              <input
                type="text"
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void handleCreateSnapshot()
                  }
                }}
                placeholder={isRu ? 'Название снимка (например: До правок под AI)...' : 'Snapshot label (e.g. Before AI edits)...'}
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleCreateSnapshot}
                disabled={savingSnapshot}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 cursor-pointer"
              >
                {savingSnapshot ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {isRu ? 'Сохранить версию' : 'Save Snapshot'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {compareBackup?.resume_profile && (() => {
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
                        onClick={() => setCompareBackup(null)}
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
                            <span key={s} className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[11px]">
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

              {(backupsQuery.data?.backups || []).length === 0 ? (
                <div className="text-center py-8 text-xs text-zinc-500">
                  {isRu
                    ? 'Сохранённых версий пока нет. Нажмите «Сохранить версию» выше — или они будут создаваться автоматически при обновлении из PDF.'
                    : 'No saved versions yet. Click "Save Snapshot" above, or backups will be created automatically when applying a PDF to the cabinet.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {(backupsQuery.data?.backups || []).map((b) => (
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
                          onClick={() => setCompareBackup(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 cursor-pointer"
                        >
                          <GitCompare className="w-3.5 h-3.5 text-indigo-400" />
                          {isRu ? 'Сравнить' : 'Compare'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRestoreBackup(b.backup_id)}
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
      )}
    </div>
  )
}
