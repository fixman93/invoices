import { useQuery } from '@tanstack/react-query'
import { ExternalLink, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ErrorState } from '@/components/ErrorState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { invoiceService } from '@/services/invoice.service'
import { INVOICE_LANGUAGES, type Company, type Invoice, type InvoiceLanguage } from '@/types/models'
import { LANGUAGE_LABELS } from '@/utils/invoice'
import { INVOICE_TEMPLATE_OPTIONS } from '@/utils/invoice-templates'

/**
 * The real PDF from the server, embedded – so what you see is exactly what gets downloaded,
 * in the company's chosen template.
 */
export const InvoicePdfPreview = ({ company, invoice }: { company: Company; invoice: Invoice }) => {
  const [lang, setLang] = useState<InvoiceLanguage>('sr')
  const templateName = INVOICE_TEMPLATE_OPTIONS.find((option) => option.id === company.invoiceTemplate)?.name ?? 'Klasični'

  const { data, isLoading, error, refetch } = useQuery({
    // Re-render whenever the invoice or the company (template, logo, stamps…) changes.
    queryKey: ['companies', company._id, 'invoices', invoice._id, 'pdf', lang, invoice.updatedAt, company.updatedAt],
    queryFn: () => invoiceService.getPdfBlob(company._id, invoice._id, lang),
    staleTime: Infinity,
  })

  const url = useMemo(() => (data ? URL.createObjectURL(data) : null), [data])
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3 space-y-0">
        <div>
          <CardTitle>Pregled fakture</CardTitle>
          <CardDescription>Šablon: {templateName} – tačno ovako izgleda preuzeti PDF.</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Tabs value={lang} onValueChange={(value) => setLang(value as InvoiceLanguage)}>
            <TabsList>
              {INVOICE_LANGUAGES.map((l) => (
                <TabsTrigger key={l} value={l}>
                  {LANGUAGE_LABELS[l]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {url && (
            <Button variant="outline" size="icon" asChild title="Otvori u novom tabu">
              <a href={url} target="_blank" rel="noreferrer" aria-label="Otvori PDF u novom tabu">
                <ExternalLink />
              </a>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <div className="relative mx-auto aspect-[210/297] w-full max-w-3xl overflow-hidden rounded-md border bg-muted">
            {url && <iframe key={url} src={`${url}#view=FitH`} title={`Faktura ${invoice.number}`} className="size-full" />}
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
