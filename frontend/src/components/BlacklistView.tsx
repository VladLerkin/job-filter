import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Clipboard, Globe, Plus, Trash2 } from 'lucide-react'
import { api } from '@/api/client'
import { useI18n } from '@/i18n'

interface BlacklistViewProps {
  onToast: (msg: string) => void
}

export function BlacklistView({ onToast }: BlacklistViewProps) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['blacklist'],
    queryFn: () => api.getBlacklist(),
  })

  const [domainInput, setDomainInput] = useState('')
  const [reasonInput, setReasonInput] = useState('')
  const [adding, setAdding] = useState(false)

  const boards = data?.boards || []
  const companies = data?.companies || []

  const pasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      setDomainInput(text)
    } catch {
      onToast(t('common.clipboardError'))
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!domainInput.trim()) return
    setAdding(true)
    try {
      await api.addBlacklist({
        domain_or_url: domainInput.trim(),
        reason: reasonInput.trim() || t('blacklist.defaultReason'),
        hide_job: true,
      })
      setDomainInput('')
      qc.invalidateQueries({ queryKey: ['blacklist'] })
      qc.invalidateQueries({ queryKey: ['jobs'] })
      onToast(t('blacklist.toast.added'))
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setAdding(false)
    }
  }

  const removeDomain = async (domain: string) => {
    try {
      await api.deleteBlacklistDomain(domain)
      qc.invalidateQueries({ queryKey: ['blacklist'] })
      qc.invalidateQueries({ queryKey: ['jobs'] })
      onToast(t('blacklist.toast.domainRemoved', { domain }))
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  const removeCompany = async (companyKey: string) => {
    try {
      await api.deleteBlacklistCompany(companyKey)
      qc.invalidateQueries({ queryKey: ['blacklist'] })
      qc.invalidateQueries({ queryKey: ['jobs'] })
      onToast(t('blacklist.toast.companyRemoved'))
    } catch (err) {
      onToast(t('common.error', { error: err instanceof Error ? err.message : String(err) }))
    }
  }

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950 p-6 space-y-6">
      <div>
        <h1 className="text-base font-semibold text-zinc-100">
          {t('blacklist.title')}
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          {t('blacklist.subtitle')}
        </p>
      </div>

      {/* Add Form */}
      <form
        onSubmit={handleAdd}
        className="max-w-5xl p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-5 space-y-1">
          <label className="text-xs text-zinc-400">{t('blacklist.domainLabel')}</label>
          <div className="flex gap-1.5">
            <input
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder={t('blacklist.domainPlaceholder')}
              className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-rose-500"
            />
            <button
              type="button"
              onClick={pasteClipboard}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
              title={t('blacklist.pasteTitle')}
            >
              <Clipboard className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="md:col-span-5 space-y-1">
          <label className="text-xs text-zinc-400">{t('blacklist.reasonLabel')}</label>
          <input
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            placeholder={t('blacklist.defaultReason')}
            className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={adding}
            className="w-full py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('common.add')}
          </button>
        </div>
      </form>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-zinc-500">{t('common.loading')}</div>
      ) : (
        <div className="max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Banned Domains */}
          <div className="rounded-xl bg-zinc-900/40 border border-zinc-800/80 overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800/80 bg-zinc-900/60 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-rose-400" />
                {t('blacklist.bannedDomains', { count: boards.length })}
              </span>
            </div>
            <div className="divide-y divide-zinc-800/60">
              {boards.length === 0 ? (
                <div className="p-5 text-xs text-zinc-500 text-center">{t('blacklist.emptyList')}</div>
              ) : (
                boards.map((b) => (
                  <div
                    key={b.domain}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-zinc-900/50"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-mono font-medium text-rose-300 truncate">
                        {b.domain}
                      </div>
                      {b.reason && (
                        <div className="text-[11px] text-zinc-500 truncate">{b.reason}</div>
                      )}
                    </div>
                    <button
                      onClick={() => removeDomain(b.domain)}
                      className="p-1.5 rounded text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Banned Companies */}
          <div className="rounded-xl bg-zinc-900/40 border border-zinc-800/80 overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800/80 bg-zinc-900/60 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5 text-amber-400" />
                {t('blacklist.bannedCompanies', { count: companies.length })}
              </span>
            </div>
            <div className="divide-y divide-zinc-800/60">
              {companies.length === 0 ? (
                <div className="p-5 text-xs text-zinc-500 text-center">{t('blacklist.emptyList')}</div>
              ) : (
                companies.map((c) => (
                  <div
                    key={c.company_key}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-zinc-900/50"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-200 truncate">
                        {c.company_name || c.company_key}
                      </div>
                      {c.ats_domain && (
                        <div className="text-[11px] font-mono text-zinc-500 truncate">
                          {c.ats_domain}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => removeCompany(c.company_key)}
                      className="p-1.5 rounded text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
