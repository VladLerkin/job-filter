import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ChevronDown,
  ChevronRight,
  FileDown,
  FileUp,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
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
  ProjectItem,
  ResumeProfile,
  ResumeProfileBackupItem,
} from '@/api/types'
import { useI18n } from '@/i18n'
import { TagInput } from '@/shared/components/TagInput'
import { DEFAULT_EXPORT_OPTIONS, EMPTY_PROFILE, makeId } from './constants'
import { AtsExportPanel } from './AtsExportPanel'
import { AtsTextPreviewModal } from './AtsTextPreviewModal'
import { SkillsSyncModal } from './SkillsSyncModal'
import { ResumeBackupsModal } from './ResumeBackupsModal'
import { ExperienceSection } from './ExperienceSection'
import { CvPdfAnalysisModal } from './CvPdfAnalysisModal'

interface ResumeCabinetViewProps {
  onToast: (msg: string) => void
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

            <ExperienceSection
              isRu={isRu}
              isOpen={openSections.experience}
              experience={profile.experience}
              onToggleOpen={() => toggleSection('experience')}
              onAdd={addExperience}
              onMove={moveExp}
              onRemove={(idx) =>
                setProfile((prev) => ({
                  ...prev,
                  experience: prev.experience.filter((_, i) => i !== idx),
                }))
              }
              onUpdate={updateExp}
            />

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

          <AtsExportPanel
            isRu={isRu}
            profile={profile}
            syncCvText={syncCvText}
            syncingMarkdown={syncingMarkdown}
            previewingText={previewingText}
            checkingAts={checkingAts}
            atsCheck={atsCheck}
            onToggleExportOption={(key, checked) =>
              setProfile((prev) => ({
                ...prev,
                export_options: {
                  ...prev.export_options,
                  [key]: checked,
                },
              }))
            }
            onSyncMarkdownToProfile={handleSyncMarkdownToProfile}
            onChangeSyncCvText={setSyncCvText}
            onPreviewAtsText={handlePreviewAtsText}
            onRecheckAts={() => runAtsCheck(profile)}
          />
        </div>
      </div>

      {previewModal && (
        <AtsTextPreviewModal
          isRu={isRu}
          preview={previewModal}
          onClose={() => setPreviewModal(null)}
        />
      )}

      {diffModal && (
        <SkillsSyncModal
          isRu={isRu}
          diffModal={diffModal}
          selectedSkillIds={selectedSkillIds}
          rescoreOnSync={rescoreOnSync}
          applyingSync={applyingSync}
          onToggleSkill={(skillId, checked) => {
            setSelectedSkillIds((prev) => {
              const next = new Set(prev)
              if (checked) next.add(skillId)
              else next.delete(skillId)
              return next
            })
          }}
          onChangeCategory={(skillId, newCat) => {
            setDiffModal((prev) =>
              prev
                ? {
                    ...prev,
                    skills_diff: prev.skills_diff.map((item) =>
                      item.skill_id === skillId ? { ...item, category_id: newCat } : item
                    ),
                  }
                : prev
            )
          }}
          onChangeRescore={setRescoreOnSync}
          onApply={handleApplySkillsSync}
          onClose={() => setDiffModal(null)}
        />
      )}

      <CvPdfAnalysisModal
        isRu={isRu}
        analyzingPdf={analyzingPdf}
        pdfAnalysis={pdfAnalysis}
        pdfDiffTab={pdfDiffTab}
        pdfSelectedSkillIds={pdfSelectedSkillIds}
        editedStructuredCv={editedStructuredCv}
        optUpdateSkills={optUpdateSkills}
        optUpdateCabinet={optUpdateCabinet}
        applyingCv={applyingCv}
        onChangeTab={setPdfDiffTab}
        onToggleSkill={(skillId, checked) => {
          setPdfSelectedSkillIds((prev) => {
            const next = new Set(prev)
            if (checked) next.add(skillId)
            else next.delete(skillId)
            return next
          })
        }}
        onChangeStructuredCv={setEditedStructuredCv}
        onChangeOptUpdateSkills={setOptUpdateSkills}
        onChangeOptUpdateCabinet={setOptUpdateCabinet}
        onApply={handleApplyPdfAnalysis}
        onClose={() => setPdfAnalysis(null)}
      />

      {versionsOpen && (
        <ResumeBackupsModal
          isRu={isRu}
          profile={profile}
          backups={backupsQuery.data?.backups || []}
          snapshotLabel={snapshotLabel}
          savingSnapshot={savingSnapshot}
          compareBackup={compareBackup}
          restoringId={restoringId}
          onChangeSnapshotLabel={setSnapshotLabel}
          onCreateSnapshot={handleCreateSnapshot}
          onSelectCompare={setCompareBackup}
          onRestoreBackup={handleRestoreBackup}
          onClose={() => {
            setVersionsOpen(false)
            setCompareBackup(null)
          }}
        />
      )}
    </div>
  )
}
