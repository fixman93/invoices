import type { Company, Invoice } from '@/types/models'
import { addDays, toDateInput } from '@/utils/format'

export interface Line {
  key: string
  productId: string
  quantity: string
  /** Set only for lines loaded from an existing invoice, so editing keeps the price it was issued with. */
  lockedPrice?: number
  lockedVatRate?: number
  /** Name stored on the invoice, shown if the product was deleted since. */
  storedName?: string
}

/** Free item (lump sum) – all fields as typed. */
export interface CustomLine {
  key: string
  name: string
  description: string
  amount: string
  /** Empty = company VAT rate. */
  vatRate: string
}

export interface InvoiceFormValues {
  /** Empty on new invoices until edited – the suggested next number is shown instead. */
  sequence: string
  /** Year in the number; empty on new invoices until edited – the issue date's year is used instead. */
  numberYear: string
  clientId: string
  issueDate: string
  serviceDate: string
  /** Empty = single service date. */
  serviceDateTo: string
  dueDate: string
  placeOfIssue: string
  placeOfWork: string
  notes: string
  issuedBy: string
  stampIds: string[]
  lines: Line[]
  customLines: CustomLine[]
}

export const newLine = (): Line => ({ key: crypto.randomUUID(), productId: '', quantity: '1' })

export const newCustomLine = (): CustomLine => ({ key: crypto.randomUUID(), name: '', description: '', amount: '', vatRate: '' })

export const initialValues = (company: Company, invoice?: Invoice): InvoiceFormValues => {
  if (invoice) {
    const match = /(\d+)\/(\d{4})$/.exec(invoice.number)
    const sequence = invoice.sequence ?? Number(match?.[1] ?? NaN)
    return {
      sequence: Number.isFinite(sequence) ? String(sequence) : '',
      numberYear: match?.[2] ?? '',
      clientId: invoice.client ?? '',
      issueDate: toDateInput(invoice.issueDate),
      serviceDate: toDateInput(invoice.serviceDate),
      serviceDateTo: toDateInput(invoice.serviceDateTo ?? null),
      dueDate: toDateInput(invoice.dueDate),
      placeOfIssue: invoice.placeOfIssue,
      placeOfWork: invoice.placeOfWork ?? '',
      notes: invoice.notes,
      issuedBy: invoice.issuedBy ?? '',
      stampIds: invoice.stampIds,
      customLines: invoice.items
        .filter((item) => item.custom)
        .map((item) => ({
          key: item._id,
          name: item.name,
          description: item.description,
          amount: String(item.unitPrice),
          vatRate: String(item.vatRate),
        })),
      lines: invoice.items.filter((item) => !item.custom).map((item) => ({
        key: item._id,
        productId: item.product ?? '',
        quantity: String(item.quantity),
        lockedPrice: item.unitPrice,
        lockedVatRate: item.vatRate,
        storedName: item.name,
      })),
    }
  }

  const today = toDateInput(new Date())
  return {
    sequence: '',
    numberYear: '',
    clientId: '',
    issueDate: today,
    serviceDate: today,
    serviceDateTo: '',
    dueDate: addDays(today, company.paymentTermDays),
    placeOfIssue: company.city,
    placeOfWork: '',
    notes: company.invoiceNote,
    issuedBy: company.issuedBy ?? '',
    stampIds: company.stamps.map((stamp) => stamp._id),
    lines: [newLine()],
    customLines: [],
  }
}

