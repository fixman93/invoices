export const CURRENCIES = ['EUR', 'RSD', 'BAM', 'USD', 'CHF', 'GBP'] as const
export type Currency = (typeof CURRENCIES)[number]

export const INVOICE_TEMPLATE_IDS = [
  'classic',
  'modern',
  'minimal',
  'elegant',
  'corporate',
  'emerald',
  'bold',
  'warm',
  'compact',
  'burgundy',
] as const
export type InvoiceTemplateId = (typeof INVOICE_TEMPLATE_IDS)[number]

export const INVOICE_LANGUAGES = ['sr', 'sl', 'de'] as const
export type InvoiceLanguage = (typeof INVOICE_LANGUAGES)[number]

export const INVOICE_STATUSES = ['unpaid', 'paid', 'cancelled'] as const
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number]

export interface User {
  id: string
  name: string
  email: string
  /** Admins (ADMIN_EMAILS on the server) can manage all users. */
  isAdmin: boolean
}

export interface AdminUser extends User {
  createdAt: string
  passwordChangedAt: string | null
  companies: number
  invoices: number
}

export interface AdminCompanySummary {
  _id: string
  name: string
  city: string
  taxId: string
  currency: Currency
  logo: CompanyImage | null
  createdAt: string
  counts: { invoices: number; products: number; clients: number; categories: number }
  invoicedTotal: number
  unpaidTotal: number
  lastInvoiceDate: string | null
}

export interface AdminUserDetail {
  user: Omit<AdminUser, 'companies' | 'invoices'>
  companies: AdminCompanySummary[]
}

export interface Party {
  name: string
  address: string
  city: string
  postalCode: string
  country: string
  taxId: string
  registrationNumber: string
  vatNumber: string
  email: string
  phone: string
}

export interface CompanyImage {
  _id: string
  key: string
  url: string
  name: string
}

export interface CompanySettings extends Party {
  website: string
  bankName: string
  bankAccount: string
  vatRate: number
  currency: Currency
  paymentTermDays: number
  invoicePrefix: string
  invoiceNote: string
  issuedBy: string
  invoiceTemplate: InvoiceTemplateId
}

export interface CompanyAccess {
  /** true = an admin is viewing someone else's company; all changes are rejected. */
  readOnly: boolean
  owner: { id: string; name: string; email: string } | null
}

export interface Company extends CompanySettings {
  _id: string
  /** Present on GET /companies/:id. */
  access?: CompanyAccess
  logo: CompanyImage | null
  stamps: CompanyImage[]
  createdAt: string
  updatedAt: string
}

export type CompanyInput = CompanySettings

export interface Product {
  _id: string
  name: string
  description: string
  code: string
  unit: string
  /** Unit price without VAT. */
  price: number
  /** `null` = company default VAT rate. */
  vatRate: number | null
  /** Category id; `null` = uncategorised. */
  category: string | null
  createdAt: string
}

export type ProductInput = Omit<Product, '_id' | 'createdAt'>

export const CATEGORY_COLORS = ['slate', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'indigo', 'violet', 'pink'] as const
export type CategoryColor = (typeof CATEGORY_COLORS)[number]

export interface Category {
  _id: string
  name: string
  color: CategoryColor
  productCount: number
}

export interface CategoryInput {
  name: string
  color?: CategoryColor
}

export interface Client extends Party {
  _id: string
}

export type ClientInput = Party

export interface InvoiceItem {
  _id: string
  product: string | null
  /** Free item (lump sum) typed on the invoice, not linked to a product. */
  custom?: boolean
  name: string
  description: string
  code: string
  unit: string
  quantity: number
  unitPrice: number
  vatRate: number
  netAmount: number
  vatAmount: number
  totalAmount: number
}

export interface InvoiceParty extends Party {
  bankName?: string
  bankAccount?: string
  website?: string
}

export interface Invoice {
  _id: string
  number: string
  /** 45 in "F-45/2026"; null on older invoices. */
  sequence?: number | null
  status: InvoiceStatus
  client: string | null
  issueDate: string
  serviceDate: string | null
  /** End of the service period; null = single date. */
  serviceDateTo: string | null
  dueDate: string | null
  placeOfIssue: string
  placeOfWork: string
  currency: Currency
  seller: InvoiceParty
  buyer: InvoiceParty
  items: InvoiceItem[]
  subtotal: number
  vatTotal: number
  total: number
  notes: string
  issuedBy: string
  stampIds: string[]
  createdAt: string
  updatedAt: string
}

export type InvoiceListItem = Pick<
  Invoice,
  '_id' | 'number' | 'status' | 'issueDate' | 'dueDate' | 'currency' | 'subtotal' | 'vatTotal' | 'total'
> & { buyer: { name: string } }

export interface InvoiceItemInput {
  productId: string
  quantity: number
  unitPrice?: number
  vatRate?: number
}

/** Free item without a product: own name, description and net amount. */
export interface CustomItemInput {
  name: string
  description: string
  amount: number
  /** Omitted = company VAT rate. */
  vatRate?: number
}

export interface InvoiceInput {
  clientId: string
  /** Manual number; omitted → next free number (new) or unchanged (edit). */
  sequence?: number
  /** Year in the number; omitted → year of the issue date (new) or unchanged (edit). */
  year?: number
  issueDate: string
  serviceDate: string | null
  /** End of the service period; null = single date. */
  serviceDateTo: string | null
  dueDate: string | null
  placeOfIssue: string
  placeOfWork: string
  notes: string
  issuedBy: string
  stampIds: string[]
  items: InvoiceItemInput[]
  customItems: CustomItemInput[]
}

export interface NextInvoiceNumber {
  sequence: number
  year: number
  prefix: string
  number: string
}
