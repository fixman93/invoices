import { Download, FileText, Loader2, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { useDownloadPdf } from '@/components/invoices/useDownloadPdf'
import { InvoiceStatusBadge } from '@/components/InvoiceStatusBadge'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useInvoices } from '@/hooks/useInvoices'
import { useCurrentCompany, useReadOnly } from '@/layouts/company-context'
import { INVOICE_LANGUAGES, type InvoiceLanguage } from '@/types/models'
import { formatDate, formatMoney } from '@/utils/format'
import { LANGUAGE_LABELS } from '@/utils/invoice'

const InvoicesPage = () => {
  const company = useCurrentCompany()
  const readOnly = useReadOnly()
  const navigate = useNavigate()
  const { data: invoices, isLoading, error, refetch } = useInvoices(company._id)
  const pdf = useDownloadPdf(company._id)
  const [pendingLang, setPendingLang] = useState<InvoiceLanguage | null>(null)

  const download = async (invoiceId: string, lang: InvoiceLanguage) => {
    setPendingLang(lang)
    await pdf.download(invoiceId, lang)
    setPendingLang(null)
  }

  const newButton = (
    <Button asChild>
      <Link to="new">
        <Plus />
        Nova faktura
      </Link>
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader title="Fakture" actions={readOnly ? undefined : newButton} />

      {isLoading && <LoadingState />}
      {error && <ErrorState error={error} onRetry={() => void refetch()} />}
      {invoices?.length === 0 && (
        <EmptyState
          icon={FileText}
          title="Još nema faktura"
          description="Napravite prvu fakturu od proizvoda i kupaca ove firme."
          action={readOnly ? undefined : newButton}
        />
      )}

      {invoices && invoices.length > 0 && (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Broj</TableHead>
                <TableHead>Kupac</TableHead>
                <TableHead>Datum</TableHead>
                <TableHead>Rok plaćanja</TableHead>
                <TableHead className="text-right">Ukupno</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Preuzmi PDF</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((invoice) => (
                <TableRow key={invoice._id} className="cursor-pointer" onClick={() => navigate(invoice._id)}>
                  <TableCell className="font-medium">
                    <Link to={invoice._id} onClick={(e) => e.stopPropagation()} className="hover:underline">
                      {invoice.number}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-56 truncate">{invoice.buyer.name}</TableCell>
                  <TableCell>{formatDate(invoice.issueDate)}</TableCell>
                  <TableCell>{formatDate(invoice.dueDate)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatMoney(invoice.total, invoice.currency)}</TableCell>
                  <TableCell>
                    <InvoiceStatusBadge status={invoice.status} />
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-1">
                      {INVOICE_LANGUAGES.map((lang) => {
                        const pending = pdf.pendingId === invoice._id && pendingLang === lang
                        return (
                          <Button
                            key={lang}
                            size="xs"
                            variant="outline"
                            className="min-w-14 font-mono uppercase"
                            title={`Preuzmi PDF – ${LANGUAGE_LABELS[lang]}`}
                            aria-label={`Preuzmi PDF ${invoice.number} – ${LANGUAGE_LABELS[lang]}`}
                            disabled={pdf.pendingId === invoice._id}
                            onClick={() => void download(invoice._id, lang)}
                          >
                            {pending ? <Loader2 className="animate-spin" /> : <Download />}
                            {lang}
                          </Button>
                        )
                      })}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

export default InvoicesPage
