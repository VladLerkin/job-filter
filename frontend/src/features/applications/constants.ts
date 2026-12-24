import type { TranslationKey } from '@/i18n'

export const PLAN_STEP_TEMPLATES: {
  stage: string
  titleKey: TranslationKey
  shortKey: TranslationKey
}[] = [
  { stage: 'ai_interview', titleKey: 'plan.tpl.ai_interview.title', shortKey: 'plan.tpl.ai_interview.short' },
  { stage: 'hr_interview', titleKey: 'plan.tpl.hr_interview.title', shortKey: 'plan.tpl.hr_interview.short' },
  { stage: 'test_task', titleKey: 'plan.tpl.test_task.title', shortKey: 'plan.tpl.test_task.short' },
  { stage: 'tech_interview', titleKey: 'plan.tpl.tech_interview.title', shortKey: 'plan.tpl.tech_interview.short' },
  { stage: 'final_interview', titleKey: 'plan.tpl.final_interview.title', shortKey: 'plan.tpl.final_interview.short' },
  { stage: 'offer', titleKey: 'plan.tpl.offer.title', shortKey: 'plan.tpl.offer.short' },
  { stage: 'custom', titleKey: 'plan.tpl.custom.title', shortKey: 'plan.tpl.custom.short' },
]
