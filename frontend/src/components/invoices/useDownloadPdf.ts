import { useState } from 'react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/services/api'
import { invoiceService } from '@/services/invoice.service'
import type { InvoiceLanguage } from '@/types/models'

/** Download / preview helpers with per-invoice loading state. */
export const useDownloadPdf = (companyId: string) => {
  const [pendingId, setPendingId] = useState<string | null>(null)

  const run = async (invoiceId: string, action: 'download' | 'preview', lang?: InvoiceLanguage) => {
    setPendingId(invoiceId)
    try {
      if (action === 'download') await invoiceService.downloadPdf(companyId, invoiceId, lang)
      else await invoiceService.previewPdf(companyId, invoiceId, lang)
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    } finally {
      setPendingId(null)
    }
  }

  return {
    pendingId,
    download: (invoiceId: string, lang?: InvoiceLanguage) => run(invoiceId, 'download', lang),
    preview: (invoiceId: string, lang?: InvoiceLanguage) => run(invoiceId, 'preview', lang),
  }
}
