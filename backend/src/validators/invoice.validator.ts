import { z } from 'zod';
import { INVOICE_STATUSES } from '../models/Invoice.js';
import { objectId } from './common.js';

const dateInput = z.coerce.date();

export const invoiceItemInputSchema = z.object({
  productId: objectId,
  quantity: z.coerce.number().positive('Količina mora biti veća od 0').max(1_000_000),
  /** Optional – defaults to the current product price. Used to keep the original price when editing. */
  unitPrice: z.coerce.number().min(0).optional(),
  /** Optional – defaults to the product / company VAT rate. */
  vatRate: z.coerce.number().min(0).max(100).optional(),
});

/** Free item without a product, e.g. a lump sum ("paušal"): own name, description and amount. */
export const customItemInputSchema = z.object({
  name: z.string().trim().min(1, 'Unesite naziv dodatne stavke').max(200),
  description: z.string().trim().max(1000).optional().default(''),
  /** Net amount (without VAT). */
  amount: z.coerce.number().min(0, 'Iznos ne može biti negativan').max(1_000_000_000),
  /** Optional – defaults to the company VAT rate. */
  vatRate: z.coerce.number().min(0).max(100).optional(),
});

export const invoiceSchema = z.object({
  clientId: objectId,
  /** Optional manual invoice number (45 → "F-45/2026"). Omitted → next free number. */
  sequence: z.coerce.number().int('Broj fakture mora biti cijeli broj').min(1, 'Broj fakture mora biti veći od 0').max(999_999).optional(),
  /** Optional year in the number ("F-45/2026"). Omitted → year of the issue date. */
  year: z.coerce.number().int('Godina mora biti cijeli broj').min(2000, 'Neispravna godina').max(2100, 'Neispravna godina').optional(),
  issueDate: dateInput,
  serviceDate: dateInput.nullable().optional().default(null),
  serviceDateTo: dateInput.nullable().optional().default(null),
  dueDate: dateInput.nullable().optional(),
  placeOfIssue: z.string().trim().max(100).optional().default(''),
  placeOfWork: z.string().trim().max(100).optional().default(''),
  notes: z.string().trim().max(2000).optional(),
  issuedBy: z.string().trim().max(100).optional(),
  status: z.enum(INVOICE_STATUSES).optional().default('unpaid'),
  stampIds: z.array(objectId).optional(),
  items: z.array(invoiceItemInputSchema).max(200).optional().default([]),
  customItems: z.array(customItemInputSchema).max(100).optional().default([]),
}).refine((invoice) => invoice.items.length + invoice.customItems.length > 0, {
  message: 'Faktura mora imati bar jednu stavku',
  path: ['items'],
}).refine((invoice) => !invoice.serviceDateTo || (invoice.serviceDate !== null && invoice.serviceDateTo >= invoice.serviceDate), {
  message: 'Datum prometa "do" ne može biti prije datuma "od"',
  path: ['serviceDateTo'],
});

export const invoiceStatusSchema = z.object({
  status: z.enum(INVOICE_STATUSES),
});

export type InvoiceInput = z.infer<typeof invoiceSchema>;
