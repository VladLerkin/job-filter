import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function extractDomain(url?: string | null): string {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function formatRelativeHours(iso?: string | null, lang: 'ru' | 'en' = 'ru'): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const diffMin = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000))
  if (lang === 'en') {
    if (diffMin < 60) return `${diffMin}m ago`
    const diffHr = Math.round(diffMin / 60)
    if (diffHr < 48) return `${diffHr}h ago`
    return `${Math.round(diffHr / 24)}d ago`
  }
  if (diffMin < 60) return `${diffMin}м назад`
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 48) return `${diffHr}ч назад`
  return `${Math.round(diffHr / 24)}д назад`
}
