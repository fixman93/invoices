import type { CompanyDocument } from '../models/Company.js';
import { calculateLine, round2 } from '../utils/money.js';
import type { PdfInvoice } from './pdf.service.js';

const SAMPLE_ITEMS = [
  { name: 'Izrada web stranice', description: 'Dizajn i programiranje', unit: 'kom', quantity: 1, unitPrice: 1200 },
  { name: 'Održavanje', description: '', unit: 'sat', quantity: 10, unitPrice: 35 },
  { name: 'Hosting (godišnje)', description: '', unit: 'kom', quantity: 1, unitPrice: 120 },
  { name: 'Logo dizajn', description: 'Tri prijedloga i izvorni fajlovi', unit: 'kom', quantity: 1, unitPrice: 250 },
];

/** Sample invoice for template previews: the company's own data as the seller, made-up buyer and items. */
export const sampleInvoice = (company: CompanyDocument): PdfInvoice => {
  const items = SAMPLE_ITEMS.map((item) => ({ ...item, vatRate: company.vatRate, ...calculateLine(item.quantity, item.unitPrice, company.vatRate) }));
  const today = new Date();
  const year = today.getFullYear();

  return {
    number: `${company.invoicePrefix}1/${year}`,
    issueDate: today,
    serviceDate: new Date(year, today.getMonth(), 1),
    serviceDateTo: today,
    dueDate: new Date(today.getTime() + company.paymentTermDays * 24 * 60 * 60 * 1000),
    placeOfIssue: company.city || 'Beograd',
    currency: company.currency,
    seller: {
      name: company.name,
      address: company.address,
      city: company.city,
      postalCode: company.postalCode,
      country: company.country,
      taxId: company.taxId,
      registrationNumber: company.registrationNumber,
      vatNumber: company.vatNumber,
      email: company.email,
      phone: company.phone,
      bankName: company.bankName,
      bankAccount: company.bankAccount,
    },
    buyer: {
      name: 'Primjer Kupac d.o.o.',
      address: 'Bulevar oslobođenja 12',
      city: 'Novi Sad',
      postalCode: '21000',
      country: 'Srbija',
      taxId: '100000001',
      email: 'kupac@example.com',
    },
    items,
    subtotal: round2(items.reduce((sum, item) => sum + item.netAmount, 0)),
    vatTotal: round2(items.reduce((sum, item) => sum + item.vatAmount, 0)),
    total: round2(items.reduce((sum, item) => sum + item.totalAmount, 0)),
    notes: company.invoiceNote,
    issuedBy: company.issuedBy || 'Ime Prezime',
  };
};
