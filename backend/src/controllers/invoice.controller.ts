import type { Request, Response } from 'express';
import { getCompany } from '../middleware/loadCompany.js';
import { InvoiceModel } from '../models/Invoice.js';
import {
  assertNumberFree,
  buildInvoiceData,
  continueCounterFrom,
  formatInvoiceNumber,
  moveCounter,
  parseInvoiceNumber,
  reserveInvoiceNumber,
  suggestNextSequence,
} from '../services/invoice.service.js';
import { INVOICE_LANGUAGES, type InvoiceLanguage } from '../services/pdf.i18n.js';
import { generateInvoicePdf, invoiceFileName } from '../services/pdf.service.js';
import { ApiError } from '../utils/ApiError.js';
import type { InvoiceInput } from '../validators/invoice.validator.js';

const findInvoice = async (req: Request) => {
  const invoice = await InvoiceModel.findOne({ _id: req.params.invoiceId, company: getCompany(req)._id });
  if (!invoice) {
    throw new ApiError(404, 'Faktura nije pronađena');
  }
  return invoice;
};

export const listInvoices = async (req: Request, res: Response): Promise<void> => {
  const invoices = await InvoiceModel.find({ company: getCompany(req)._id })
    .select('number status issueDate dueDate currency buyer.name subtotal vatTotal total createdAt')
    .sort({ issueDate: -1, createdAt: -1 });
  res.json({ success: true, message: 'OK', data: invoices });
};

/** GET …/invoices/next-number?year=2026 – the number a new invoice would get in that year. */
export const getNextInvoiceNumber = async (req: Request, res: Response): Promise<void> => {
  const company = getCompany(req);
  const requested = Number(req.query.year);
  const year = Number.isInteger(requested) && requested >= 2000 && requested <= 2100 ? requested : new Date().getFullYear();
  const sequence = await suggestNextSequence(company, year);
  res.json({
    success: true,
    message: 'OK',
    data: { sequence, year, prefix: company.invoicePrefix, number: formatInvoiceNumber(company.invoicePrefix, sequence, year) },
  });
};

export const getInvoice = async (req: Request, res: Response): Promise<void> => {
  res.json({ success: true, message: 'OK', data: await findInvoice(req) });
};

export const createInvoice = async (req: Request, res: Response): Promise<void> => {
  const company = getCompany(req);
  const input = req.body as InvoiceInput;

  const data = await buildInvoiceData(company, input);
  const year = input.year ?? input.issueDate.getFullYear();

  let invoice;
  if (input.sequence) {
    const number = formatInvoiceNumber(company.invoicePrefix, input.sequence, year);
    await assertNumberFree(company, number);
    invoice = await InvoiceModel.create({ ...data, number, sequence: input.sequence, company: company._id });
    await continueCounterFrom(company, year, input.sequence);
  } else {
    const { number, sequence } = await reserveInvoiceNumber(company, year);
    invoice = await InvoiceModel.create({ ...data, number, sequence, company: company._id });
  }

  res.status(201).json({ success: true, message: 'Faktura je kreirana', data: invoice });
};

export const updateInvoice = async (req: Request, res: Response): Promise<void> => {
  const company = getCompany(req);
  const invoice = await findInvoice(req);
  const input = req.body as InvoiceInput;
  const data = await buildInvoiceData(company, input);

  // Renumber only when the number or its year was actually sent, so other edits never touch it.
  const old = parseInvoiceNumber(invoice.number);
  const oldSequence = invoice.sequence ?? old.sequence;
  const year = input.year ?? old.year ?? input.issueDate.getFullYear();
  const sequence = input.sequence ?? oldSequence;
  const wantsRenumber = (input.sequence !== undefined || input.year !== undefined) && sequence !== null;
  const newNumber = wantsRenumber ? formatInvoiceNumber(company.invoicePrefix, sequence, year) : invoice.number;
  const renumbered = wantsRenumber && newNumber !== invoice.number;
  if (renumbered) {
    await assertNumberFree(company, newNumber, invoice._id);
  }

  // Keep the seller as it was when the invoice was issued.
  const { seller: _seller, ...rest } = data;
  invoice.set(renumbered ? { ...rest, number: newNumber, sequence } : rest);
  await invoice.save();

  if (renumbered && oldSequence !== null && sequence !== null && old.year === year) {
    await moveCounter(company, year, oldSequence, sequence);
  }

  res.json({ success: true, message: 'Faktura je sačuvana', data: invoice });
};

export const updateInvoiceStatus = async (req: Request, res: Response): Promise<void> => {
  const invoice = await findInvoice(req);
  invoice.status = (req.body as { status: typeof invoice.status }).status;
  await invoice.save();
  res.json({ success: true, message: 'Status je promijenjen', data: invoice });
};

export const deleteInvoice = async (req: Request, res: Response): Promise<void> => {
  const invoice = await findInvoice(req);
  await invoice.deleteOne();
  res.json({ success: true, message: 'Faktura je obrisana' });
};

const isInvoiceLanguage = (value: unknown): value is InvoiceLanguage =>
  typeof value === 'string' && (INVOICE_LANGUAGES as readonly string[]).includes(value);

/** GET …/pdf?lang=sr|sl|de – every invoice can be downloaded in each language (default: sr). */
export const downloadInvoicePdf = async (req: Request, res: Response): Promise<void> => {
  const { lang } = req.query;
  if (lang !== undefined && !isInvoiceLanguage(lang)) {
    throw new ApiError(400, `Nepodržan jezik. Dozvoljeno: ${INVOICE_LANGUAGES.join(', ')}`);
  }
  const language = lang ?? 'sr';

  const invoice = await findInvoice(req);
  const pdf = await generateInvoicePdf(invoice, getCompany(req), language);
  const fileName = invoiceFileName(invoice, language);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Length', pdf.length);
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(pdf);
};
