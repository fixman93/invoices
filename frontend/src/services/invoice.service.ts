import type { ApiResponse } from '@/types/api'
import type { Invoice, InvoiceInput, InvoiceLanguage, InvoiceListItem, InvoiceStatus, NextInvoiceNumber } from '@/types/models'
import { openPdfInNewTab } from '@/utils/open-pdf'
import { api } from './api'

const base = (companyId: string) => `/companies/${companyId}/invoices`

const fetchPdf = async (companyId: string, id: string, lang?: InvoiceLanguage) => {
  const res = await api.get<Blob>(`${base(companyId)}/${id}/pdf`, { responseType: 'blob', params: { lang } })
  const disposition = String(res.headers['content-disposition'] ?? '')
  const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'faktura.pdf'
  return { blob: res.data, fileName }
}

export const invoiceService = {
  list: async (companyId: string) => (await api.get<ApiResponse<InvoiceListItem[]>>(base(companyId))).data.data,
  nextNumber: async (companyId: string, year: number) =>
    (await api.get<ApiResponse<NextInvoiceNumber>>(`${base(companyId)}/next-number`, { params: { year } })).data.data,
  get: async (companyId: string, id: string) =>
    (await api.get<ApiResponse<Invoice>>(`${base(companyId)}/${id}`)).data.data,
  create: async (companyId: string, body: InvoiceInput) =>
    (await api.post<ApiResponse<Invoice>>(base(companyId), body)).data.data,
  update: async (companyId: string, id: string, body: InvoiceInput) =>
    (await api.put<ApiResponse<Invoice>>(`${base(companyId)}/${id}`, body)).data.data,
  setStatus: async (companyId: string, id: string, status: InvoiceStatus) =>
    (await api.patch<ApiResponse<Invoice>>(`${base(companyId)}/${id}/status`, { status })).data.data,
  remove: async (companyId: string, id: string) => {
    await api.delete(`${base(companyId)}/${id}`)
  },

  /** The PDF as a Blob, e.g. for the embedded preview. */
  getPdfBlob: async (companyId: string, id: string, lang?: InvoiceLanguage) => (await fetchPdf(companyId, id, lang)).blob,

  downloadPdf: async (companyId: string, id: string, lang?: InvoiceLanguage) => {
    const { blob, fileName } = await fetchPdf(companyId, id, lang)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  },

  /** Opens the PDF in a new tab. */
  previewPdf: (companyId: string, id: string, lang?: InvoiceLanguage) =>
    openPdfInNewTab(async () => (await fetchPdf(companyId, id, lang)).blob),
}
