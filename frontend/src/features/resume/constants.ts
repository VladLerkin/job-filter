import type { PdfExportOptions, ResumeProfile } from '@/api/types'

export const DEFAULT_EXPORT_OPTIONS: PdfExportOptions = {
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

export const EMPTY_PROFILE: ResumeProfile = {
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

export const EXPORT_CHECKBOXES: Array<{
  key: keyof PdfExportOptions
  labelRu: string
  labelEn: string
  highlight?: boolean
}> = [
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

export function makeId() {
  return Math.random().toString(36).slice(2, 11)
}
