import { Download, ExternalLink, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { INVOICE_LANGUAGES, type InvoiceLanguage } from '@/types/models'
import { LANGUAGE_LABELS } from '@/utils/invoice'
import { useDownloadPdf } from './useDownloadPdf'

/** One download + preview button pair for every invoice language. */
export const InvoicePdfButtons = ({ companyId, invoiceId }: { companyId: string; invoiceId: string }) => {
  const pdf = useDownloadPdf(companyId)
  const [activeLang, setActiveLang] = useState<InvoiceLanguage | null>(null)
  const busy = pdf.pendingId === invoiceId

  const run = async (lang: InvoiceLanguage, action: 'download' | 'preview') => {
    setActiveLang(lang)
    await (action === 'download' ? pdf.download(invoiceId, lang) : pdf.preview(invoiceId, lang))
    setActiveLang(null)
  }

  return (
    <div className="flex flex-wrap gap-2">
      {INVOICE_LANGUAGES.map((lang) => (
        <div key={lang} className="flex">
          <Button className="rounded-r-none" disabled={busy} onClick={() => void run(lang, 'download')}>
            {busy && activeLang === lang ? <Loader2 className="animate-spin" /> : <Download />}
            PDF – {LANGUAGE_LABELS[lang]}
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="rounded-l-none border-l-0"
            aria-label={`Otvori PDF – ${LANGUAGE_LABELS[lang]}`}
            title="Otvori u novom tabu"
            disabled={busy}
            onClick={() => void run(lang, 'preview')}
          >
            <ExternalLink />
          </Button>
        </div>
      ))}
    </div>
  )
}
