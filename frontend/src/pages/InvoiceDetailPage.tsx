import { ChevronLeft, Pencil, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ErrorState } from '@/components/ErrorState'
import { InvoicePdfButtons } from '@/components/invoices/InvoicePdfButtons'
import { InvoicePdfPreview } from '@/components/invoices/InvoicePdfPreview'
import { InvoiceStatusBadge } from '@/components/InvoiceStatusBadge'
import { LoadingState } from '@/components/LoadingState'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useInvoice, useInvoiceMutations } from '@/hooks/useInvoices'
import { useCurrentCompany, useReadOnly } from '@/layouts/company-context'
import { getApiErrorMessage } from '@/services/api'
import { INVOICE_STATUSES, type InvoiceStatus } from '@/types/models'
import { STATUS_LABELS } from '@/utils/invoice'

const InvoiceDetailPage = () => {
  const company = useCurrentCompany()
  const readOnly = useReadOnly()
  const { invoiceId = '' } = useParams()
  const navigate = useNavigate()
  const { data: invoice, isLoading, error, refetch } = useInvoice(company._id, invoiceId)
  const { setStatus, remove } = useInvoiceMutations(company._id)

  if (isLoading) return <LoadingState />
  if (error || !invoice) return <ErrorState error={error ?? new Error('Faktura nije pronađena')} onRetry={() => void refetch()} />

  return (
    <div className="space-y-6">
      <Link
        to={`/companies/${company._id}/invoices`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        Sve fakture
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">Faktura {invoice.number}</h2>
          <InvoiceStatusBadge status={invoice.status} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <>
          <Select
            value={invoice.status}
            onValueChange={(status) =>
              setStatus.mutate(
                { id: invoice._id, status: status as InvoiceStatus },
                {
                  onSuccess: () => toast.success('Status je promijenjen'),
                  onError: (err) => toast.error(getApiErrorMessage(err)),
                },
              )
            }
          >
            <SelectTrigger className="w-36" aria-label="Status fakture">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INVOICE_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" asChild>
            <Link to="edit">
              <Pencil />
              Izmijeni
            </Link>
          </Button>
          <ConfirmDialog
            trigger={
              <Button variant="ghost" size="icon" aria-label="Obriši fakturu">
                <Trash2 />
              </Button>
            }
            title={`Obrisati fakturu ${invoice.number}?`}
            description="Faktura će biti trajno obrisana. Broj fakture se neće ponovo koristiti."
            onConfirm={() =>
              remove.mutate(invoice._id, {
                onSuccess: () => {
                  toast.success('Faktura je obrisana')
                  navigate(`/companies/${company._id}/invoices`, { replace: true })
                },
                onError: (err) => toast.error(getApiErrorMessage(err)),
              })
            }
          />
            </>
          )}
        </div>
      </div>

      <InvoicePdfButtons companyId={company._id} invoiceId={invoice._id} />

      <InvoicePdfPreview company={company} invoice={invoice} />
    </div>
  )
}

export default InvoiceDetailPage
