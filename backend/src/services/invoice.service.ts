import { Types } from 'mongoose';
import { ClientModel } from '../models/Client.js';
import { CompanyModel, type CompanyDocument } from '../models/Company.js';
import { InvoiceModel } from '../models/Invoice.js';
import { ProductModel } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { calculateLine, round2 } from '../utils/money.js';
import type { InvoiceInput } from '../validators/invoice.validator.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const formatInvoiceNumber = (prefix: string, sequence: number, year: number) => `${prefix}${sequence}/${year}`;

/** { sequence: 45, year: 2026 } from "F-45/2026"; nulls if the number has another shape. */
export const parseInvoiceNumber = (number: string) => {
  const match = /(\d+)\/(\d{4})$/.exec(number);
  return { sequence: match ? Number(match[1]) : null, year: match ? Number(match[2]) : null };
};

const MAX_SKIPS = 1000;

const isNumberTaken = async (company: CompanyDocument, number: string, excludeId?: Types.ObjectId) =>
  Boolean(await InvoiceModel.exists({ company: company._id, number, ...(excludeId && { _id: { $ne: excludeId } }) }));

/** Throws 409 if another invoice of this company already uses the number. */
export const assertNumberFree = async (company: CompanyDocument, number: string, excludeId?: Types.ObjectId) => {
  if (await isNumberTaken(company, number, excludeId)) {
    throw new ApiError(409, `Faktura broj ${number} već postoji`);
  }
};

/** Highest number already used in `year` (0 if none), e.g. 12 when "F-12/2025" exists. */
const maxSequenceInYear = async (company: CompanyDocument, year: number): Promise<number> => {
  const invoices = await InvoiceModel.find({ company: company._id, number: { $regex: `/${year}$` } }, { number: 1, sequence: 1 }).lean();
  return invoices.reduce((max, invoice) => Math.max(max, invoice.sequence ?? parseInvoiceNumber(invoice.number).sequence ?? 0), 0);
};

/**
 * Next number for `year`, skipping numbers that are already used. Read-only.
 * The counter's year continues from the counter; any other year continues from its highest existing number.
 */
export const suggestNextSequence = async (company: CompanyDocument, year: number): Promise<number> => {
  const fresh = await CompanyModel.findById(company._id, { invoiceCounter: 1 }).lean();
  const counter = fresh?.invoiceCounter;
  let sequence = counter?.year === year ? (counter.value ?? 0) + 1 : (await maxSequenceInYear(company, year)) + 1;
  for (let i = 0; i < MAX_SKIPS && (await isNumberTaken(company, formatInvoiceNumber(company.invoicePrefix, sequence, year))); i += 1) {
    sequence += 1;
  }
  return sequence;
};

/** Atomically bumps the yearly counter by one. Numbering restarts each year. */
const incrementCounter = async (company: CompanyDocument, year: number): Promise<number> => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const sameYear = await CompanyModel.findOneAndUpdate(
      { _id: company._id, 'invoiceCounter.year': year },
      { $inc: { 'invoiceCounter.value': 1 } },
      { returnDocument: 'after', projection: { invoiceCounter: 1 } },
    );
    if (sameYear) return sameYear.invoiceCounter?.value ?? 1;

    // First invoice in a new year: reset the counter (only if nobody else already did).
    const reset = await CompanyModel.findOneAndUpdate(
      { _id: company._id, 'invoiceCounter.year': { $ne: year } },
      { $set: { invoiceCounter: { year, value: 1 } } },
      { returnDocument: 'after', projection: { invoiceCounter: 1 } },
    );
    if (reset) return 1;
  }
  throw new ApiError(409, 'Nije moguće dodijeliti broj fakture, pokušajte ponovo');
};

/** Reserves the next free number, e.g. "F-46/2026". Numbers already used (entered by hand) are skipped. */
export const reserveInvoiceNumber = async (company: CompanyDocument, year: number) => {
  // An earlier year than the counter's: continue that year's numbering without rewinding the current counter.
  const fresh = await CompanyModel.findById(company._id, { invoiceCounter: 1 }).lean();
  if ((fresh?.invoiceCounter?.year ?? 0) > year) {
    const sequence = await suggestNextSequence(company, year);
    return { sequence, number: formatInvoiceNumber(company.invoicePrefix, sequence, year) };
  }

  for (let i = 0; i < MAX_SKIPS; i += 1) {
    const sequence = await incrementCounter(company, year);
    const number = formatInvoiceNumber(company.invoicePrefix, sequence, year);
    if (!(await isNumberTaken(company, number))) return { sequence, number };
  }
  throw new ApiError(409, 'Nije moguće dodijeliti broj fakture, pokušajte ponovo');
};

/** After a number is entered by hand, the next automatic number continues from it (45 → 46). */
export const continueCounterFrom = async (company: CompanyDocument, year: number, sequence: number) => {
  // Don't let an invoice back-dated to an earlier year rewind the current year's counter.
  await CompanyModel.updateOne(
    { _id: company._id, 'invoiceCounter.year': { $lte: year } },
    { $set: { invoiceCounter: { year, value: sequence } } },
  );
};

/** When the most recent invoice's number is corrected (e.g. typo 450 → 45), the counter follows it. */
export const moveCounter = async (company: CompanyDocument, year: number, from: number, to: number) => {
  await CompanyModel.updateOne(
    { _id: company._id, 'invoiceCounter.year': year, 'invoiceCounter.value': from },
    { $set: { 'invoiceCounter.value': to } },
  );
};

const sellerSnapshot = (company: CompanyDocument) => ({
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
  website: company.website,
  bankName: company.bankName,
  bankAccount: company.bankAccount,
});

/**
 * Turns validated input into the invoice fields that get stored: buyer/seller snapshots,
 * line items priced from the company's products, and totals. All amounts are computed on the server.
 */
export const buildInvoiceData = async (company: CompanyDocument, input: InvoiceInput) => {
  const client = await ClientModel.findOne({ _id: input.clientId, company: company._id }).lean();
  if (!client) {
    throw new ApiError(400, 'Kupac nije pronađen');
  }

  const productIds = [...new Set(input.items.map((item) => item.productId))];
  const products = await ProductModel.find({ _id: { $in: productIds }, company: company._id }).lean();
  const productMap = new Map(products.map((product) => [product._id.toString(), product]));

  const items = input.items.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new ApiError(400, 'Jedan od proizvoda više ne postoji');
    }

    const unitPrice = round2(item.unitPrice ?? product.price);
    const vatRate = item.vatRate ?? product.vatRate ?? company.vatRate;

    return {
      product: product._id as Types.ObjectId | null,
      custom: false,
      name: product.name,
      description: product.description,
      code: product.code,
      unit: product.unit,
      quantity: item.quantity,
      unitPrice,
      vatRate,
      ...calculateLine(item.quantity, unitPrice, vatRate),
    };
  });

  // Free items go after the products, in the order they were entered.
  for (const item of input.customItems) {
    const unitPrice = round2(item.amount);
    const vatRate = item.vatRate ?? company.vatRate;
    items.push({
      product: null,
      custom: true,
      name: item.name,
      description: item.description,
      code: '',
      unit: '', // the unit column is too narrow for "paušal" – left empty, quantity 1
      quantity: 1,
      unitPrice,
      vatRate,
      ...calculateLine(1, unitPrice, vatRate),
    });
  }

  const subtotal = round2(items.reduce((sum, item) => sum + item.netAmount, 0));
  const vatTotal = round2(items.reduce((sum, item) => sum + item.vatAmount, 0));

  const validStampIds = new Set(company.stamps.map((stamp) => stamp._id.toString()));
  const stampIds = (input.stampIds ?? [...validStampIds])
    .filter((id) => validStampIds.has(id))
    .map((id) => new Types.ObjectId(id));

  const dueDate =
    input.dueDate === undefined
      ? new Date(input.issueDate.getTime() + company.paymentTermDays * DAY_MS)
      : input.dueDate;

  return {
    client: client._id,
    issueDate: input.issueDate,
    serviceDate: input.serviceDate,
    serviceDateTo: input.serviceDateTo,
    dueDate,
    placeOfIssue: input.placeOfIssue || company.city,
    placeOfWork: input.placeOfWork,
    status: input.status,
    notes: input.notes ?? company.invoiceNote,
    issuedBy: input.issuedBy ?? company.issuedBy,
    currency: company.currency,
    seller: sellerSnapshot(company),
    buyer: {
      name: client.name,
      address: client.address,
      city: client.city,
      postalCode: client.postalCode,
      country: client.country,
      taxId: client.taxId,
      registrationNumber: client.registrationNumber,
      vatNumber: client.vatNumber,
      email: client.email,
      phone: client.phone,
    },
    items,
    subtotal,
    vatTotal,
    total: round2(subtotal + vatTotal),
    stampIds,
  };
};

/** VAT totals grouped by rate, for the invoice summary. */
export const vatBreakdown = (items: { vatRate: number; netAmount: number; vatAmount: number }[]) => {
  const groups = new Map<number, { rate: number; base: number; vat: number }>();
  for (const item of items) {
    const group = groups.get(item.vatRate) ?? { rate: item.vatRate, base: 0, vat: 0 };
    group.base = round2(group.base + item.netAmount);
    group.vat = round2(group.vat + item.vatAmount);
    groups.set(item.vatRate, group);
  }
  return [...groups.values()].sort((a, b) => b.rate - a.rate);
};
