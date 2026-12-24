import { X } from 'lucide-react'

interface AtsTextPreviewModalProps {
  isRu: boolean
  preview: { raw_text: string; pdf_size_bytes: number }
  onClose: () => void
}

export function AtsTextPreviewModal({ isRu, preview, onClose }: AtsTextPreviewModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[85vh] rounded-2xl border border-zinc-800 bg-zinc-900 flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              {isRu ? 'Сырой текст из PDF (как видит ATS)' : 'Raw Extracted PDF Text (ATS View)'}
            </h3>
            <p className="text-[11px] text-zinc-400">
              PDF: {(preview.pdf_size_bytes / 1024).toFixed(1)} KB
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
        <pre className="flex-1 overflow-y-auto p-5 text-xs font-mono text-zinc-200 whitespace-pre-wrap leading-relaxed bg-zinc-950">
          {preview.raw_text}
        </pre>
      </div>
    </div>
  )
}
