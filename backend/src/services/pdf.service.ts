import { createRequire } from 'node:module';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { isR2Configured } from '../config/env.js';
import type { CompanyDocument } from '../models/Company.js';
import { vatBreakdown } from './invoice.service.js';
import { PDF_LABELS, translateUnit, type InvoiceLanguage, type PdfLabels } from './pdf.i18n.js';
import { getInvoiceTemplate, type InvoiceTemplate } from './pdf.templates.js';
import { getFileBuffer } from './storage.service.js';

// DejaVu covers č, ć, đ, š, ž and Cyrillic – the built-in PDF fonts don't.
const fontDir = path.join(path.dirname(createRequire(import.meta.url).resolve('dejavu-fonts-ttf/package.json')), 'ttf');

const MARGIN = 40;

const moneyFormat = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 });

const money = (value: number) => moneyFormat.format(value);
/** "04.12.2026." in sr/sl, "04.12.2026" in German (no trailing dot). */
const formatDate = (value: Date | null | undefined, language: InvoiceLanguage) => {
  if (!value) return '—';
  const d = new Date(value);
  const date = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
  return language === 'de' ? date : `${date}.`;
};

type ColumnKey = keyof PdfLabels['columns'];

interface Column {
  key: ColumnKey;
  width: number;
  align: 'left' | 'right' | 'center';
}

const COLUMNS: Column[] = [
  { key: 'index', width: 28, align: 'center' },
  { key: 'name', width: 137, align: 'left' },
  { key: 'unit', width: 30, align: 'center' },
  { key: 'quantity', width: 38, align: 'right' },
  { key: 'unitPrice', width: 60, align: 'right' },
  { key: 'netAmount', width: 62, align: 'right' },
  { key: 'vatRate', width: 34, align: 'right' },
  { key: 'vatAmount', width: 56, align: 'right' },
  { key: 'totalAmount', width: 70, align: 'right' },
];

/** What the renderer needs from an invoice – a stored invoice or the sample used for template previews. */
export interface PdfParty {
  name: string;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
  country?: string | null;
  taxId?: string | null;
  registrationNumber?: string | null;
  vatNumber?: string | null;
  email?: string | null;
  phone?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
}

export interface PdfInvoice {
  number: string;
  issueDate: Date;
  serviceDate?: Date | null;
  /** End of the service period; null/missing = single date. */
  serviceDateTo?: Date | null;
  dueDate?: Date | null;
  placeOfIssue?: string | null;
  placeOfWork?: string | null;
  currency: string;
  seller: PdfParty;
  buyer: PdfParty;
  items: {
    name: string;
    description?: string | null;
    unit: string;
    quantity: number;
    unitPrice: number;
    vatRate: number;
    netAmount: number;
    vatAmount: number;
    totalAmount: number;
  }[];
  subtotal: number;
  vatTotal: number;
  total: number;
  notes?: string | null;
  issuedBy?: string | null;
  stampIds?: { toString(): string }[];
}

export interface PdfImages {
  logo: Buffer | null;
  stamps: Buffer[];
}

const partyLines = (party: PdfParty, t: PdfLabels): string[] =>
  [
    party.address,
    [party.postalCode, party.city].filter(Boolean).join(' '),
    party.country,
    party.taxId && `${t.taxId}: ${party.taxId}`,
    party.registrationNumber && `${t.registrationNumber}: ${party.registrationNumber}`,
    party.vatNumber && `${t.vatNumber}: ${party.vatNumber}`,
    party.phone && `${t.phone}: ${party.phone}`,
    party.email && `${t.email}: ${party.email}`,
  ].filter((line): line is string => Boolean(line));

/** Logo and the stamps selected on the invoice (or all stamps when `stampIds` is undefined). */
export const loadImages = async (company: CompanyDocument, stampIds?: { toString(): string }[]): Promise<PdfImages> => {
  if (!isR2Configured) return { logo: null, stamps: [] };

  const selected = stampIds && new Set(stampIds.map((id) => id.toString()));
  const stamps = company.stamps.filter((stamp) => !selected || selected.has(stamp._id.toString()));

  const [logo, ...stampBuffers] = await Promise.all([
    company.logo ? getFileBuffer(company.logo.key) : Promise.resolve(null),
    ...stamps.map((stamp) => getFileBuffer(stamp.key)),
  ]);

  return { logo, stamps: stampBuffers.filter((buffer): buffer is Buffer => buffer !== null) };
};

/** Renders an invoice with the given template; images are passed in so previews can reuse it. */
export const renderInvoicePdf = (
  invoice: PdfInvoice,
  { logo, stamps }: PdfImages,
  template: InvoiceTemplate,
  language: InvoiceLanguage = 'sr',
): Promise<Buffer> => {
  const t = PDF_LABELS[language];
  const c = template.colors;
  const { layout, style } = template;

  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    bufferPages: true,
    lang: language,
    info: { Title: `${t.documentName} ${invoice.number}`, Author: invoice.seller.name, Creator: 'Invoices' },
  });
  doc.registerFont('Regular', path.join(fontDir, template.fonts.regular));
  doc.registerFont('Bold', path.join(fontDir, template.fonts.bold));

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;
  const sidebar = layout.header === 'sidebar';
  const SIDEBAR_WIDTH = 150;
  /** Main content area – narrower when the sidebar takes the left side. */
  const X = sidebar ? SIDEBAR_WIDTH + 24 : MARGIN;
  const W = pageWidth - MARGIN - X;
  const RIGHT = X + W;
  const footerReserve = layout.seller === 'footer' ? 56 : 30;
  const bottomLimit = () => pageHeight - MARGIN - footerReserve;
  const currency = invoice.currency;

  if (sidebar) {
    const drawSidebarBand = () => {
      doc.save().rect(0, 0, SIDEBAR_WIDTH, pageHeight).fill(c.accent).restore();
    };
    drawSidebarBand();
    doc.on('pageAdded', drawSidebarBand);
  }

  // ── Small drawing helpers ───────────────────────────────────────────────
  const drawImage = (image: Buffer, x: number, y: number, options: PDFKit.Mixins.ImageOption) => {
    try {
      doc.image(image, x, y, options);
      return true;
    } catch {
      return false; // Corrupt / unsupported image – render the invoice without it.
    }
  };

  const hRule = (y: number, x1: number, x2: number, color: string, width = 0.8) => {
    doc.moveTo(x1, y).lineTo(x2, y).lineWidth(width).strokeColor(color).stroke();
  };

  /** "<Number>: F-1/2026" with label and value in different weights, aligned within [x, x + width]. */
  const drawNumberLine = (
    x: number,
    y: number,
    width: number,
    align: 'left' | 'right' | 'center',
    labelColor: string,
    valueColor: string,
    size = 11,
  ) => {
    const label = `${t.number}: `;
    doc.font('Bold').fontSize(size);
    const valueWidth = doc.widthOfString(invoice.number);
    doc.font('Regular');
    const labelWidth = doc.widthOfString(label);
    const total = valueWidth + labelWidth;
    const start = align === 'left' ? x : align === 'right' ? x + width - total : x + (width - total) / 2;
    doc.fillColor(labelColor).text(label, start, y, { lineBreak: false });
    doc.font('Bold').fillColor(valueColor).text(invoice.number, start + labelWidth, y, { lineBreak: false });
    return y + size + 5;
  };

  const sectionTitle = (title: string, x: number, y: number, width: number, color = c.label, align: 'left' | 'center' | 'right' = 'left') => {
    doc.font('Bold').fontSize(8).fillColor(color).text(title.toUpperCase(), x, y, { width, characterSpacing: 0.5, align });
    return doc.y;
  };

  /** Seller details as one flowing text: "Glavna 1, 81000 Podgorica · PIB: … · Tel: …". */
  const sellerSummary = (withBank: boolean) => {
    const s = invoice.seller;
    const parts = [
      [s.address, [s.postalCode, s.city].filter(Boolean).join(' '), s.country].filter(Boolean).join(', '),
      s.taxId && `${t.taxId}: ${s.taxId}`,
      s.registrationNumber && `${t.registrationNumber}: ${s.registrationNumber}`,
      s.vatNumber && `${t.vatNumber}: ${s.vatNumber}`,
      s.phone && `${t.phone}: ${s.phone}`,
      s.email,
      withBank && s.bankAccount && `${t.bankAccount}: ${s.bankAccount}${s.bankName ? ` (${s.bankName})` : ''}`,
    ];
    return parts.filter(Boolean).join('  ·  ');
  };

  /** Title + name + detail lines of a party. Returns the bottom y (frame padding included). */
  const drawParty = (title: string, party: PdfParty, x: number, top: number, width: number) => {
    const pad = style.parties === 'plain' ? 0 : 10;
    const innerX = x + pad;
    const innerWidth = width - pad * 2;
    sectionTitle(title, innerX, top + (style.parties === 'boxed' ? pad : 0), innerWidth);
    doc.moveDown(0.3);
    doc.font('Bold').fontSize(11).fillColor(c.text).text(party.name, innerX, doc.y, { width: innerWidth });
    doc.font('Regular').fontSize(9).fillColor(c.text);
    for (const line of partyLines(party, t)) {
      doc.text(line, { width: innerWidth });
    }
    return doc.y + (style.parties === 'boxed' ? pad : 0);
  };

  const framePart = (x: number, top: number, width: number, bottom: number) => {
    if (style.parties === 'boxed') {
      doc.roundedRect(x, top, width, bottom - top, 6).lineWidth(0.8).strokeColor(c.border).stroke();
    } else if (style.parties === 'accentBar') {
      doc.moveTo(x + 1, top).lineTo(x + 1, bottom).lineWidth(2.5).strokeColor(c.accent).stroke();
    }
  };

  const serviceFrom = invoice.serviceDate ?? invoice.issueDate;
  const serviceTo = invoice.serviceDateTo;
  const serviceDate =
    serviceTo && formatDate(serviceTo, language) !== formatDate(serviceFrom, language)
      ? `${formatDate(serviceFrom, language)} – ${formatDate(serviceTo, language)}`
      : formatDate(serviceFrom, language);

  const details: [string, string][] = [
    [t.issueDate, formatDate(invoice.issueDate, language)],
    [t.serviceDate, serviceDate],
    [t.dueDate, formatDate(invoice.dueDate, language)],
    [t.placeOfIssue, invoice.placeOfIssue || '—'],
    ...(invoice.placeOfWork ? [[t.placeOfWork, invoice.placeOfWork] as [string, string]] : []),
    [t.currency, currency],
  ];

  const panelBackground = (x: number, top: number, width: number, height: number) => {
    if (style.details === 'bar') {
      doc.rect(x, top, width, height).lineWidth(0.8).fillAndStroke(c.panel, c.border);
    } else if (style.details === 'outlined') {
      doc.roundedRect(x, top, width, height, 4).lineWidth(0.8).strokeColor(c.accent).stroke();
    } else {
      hRule(top, x, x + width, c.accent, 1);
      hRule(top + height, x, x + width, c.accent, 1);
    }
  };

  /** Dates as one horizontal row of label/value cells. */
  const drawDetailsBar = (x: number, top: number, width: number) => {
    const cellWidth = width / details.length;
    const textWidth = cellWidth - 16;
    doc.font('Regular').fontSize(7.5);
    // Some translations wrap to two lines, so size the row to the tallest label.
    const labelHeight = Math.max(...details.map(([label]) => doc.heightOfString(label, { width: textWidth })));
    // A service period ("01.12. – 31.12.") or a long place may wrap too.
    doc.font('Bold').fontSize(9);
    const valueHeight = Math.max(...details.map(([, value]) => doc.heightOfString(value, { width: textWidth })));
    const height = labelHeight + valueHeight + 15;
    panelBackground(x, top, width, height);
    details.forEach(([label, value], i) => {
      const cx = x + i * cellWidth + 8;
      doc.font('Regular').fontSize(7.5).fillColor(c.muted).text(label, cx, top + 6, { width: textWidth });
      doc.font('Bold').fontSize(9).fillColor(c.text).text(value, cx, top + 9 + labelHeight, { width: textWidth });
    });
    return top + height;
  };

  /** Dates as a vertical list: label left, value right. */
  const drawDetailsList = (x: number, top: number, width: number, colors = { label: c.muted, value: c.text }, background = true) => {
    const pad = background && style.details !== 'lines' ? 10 : 0;
    const labelWidth = (width - pad * 2) * 0.55;
    const valueWidth = width - pad * 2 - labelWidth;
    const rowHeights = details.map(([label, value]) => {
      const labelHeight = doc.font('Regular').fontSize(8).heightOfString(label, { width: labelWidth - 4 });
      const valueHeight = doc.font('Bold').fontSize(9).heightOfString(value, { width: valueWidth });
      return Math.max(labelHeight, valueHeight, 10) + 6;
    });
    const height = rowHeights.reduce((a, b) => a + b, 0) + 12;
    if (background) panelBackground(x, top, width, height);
    let y = top + 8;
    details.forEach(([label, value], i) => {
      doc.font('Regular').fontSize(8).fillColor(colors.label).text(label, x + pad, y, { width: labelWidth - 4 });
      doc.font('Bold').fontSize(9).fillColor(colors.value).text(value, x + pad + labelWidth, y - 0.5, { width: valueWidth, align: 'right' });
      y += rowHeights[i]!;
    });
    return top + height;
  };

  // ── Header ──────────────────────────────────────────────────────────────
  let headerBottom = MARGIN;

  switch (layout.header) {
    case 'banner': {
      const bannerHeight = 100;
      doc.rect(0, 0, pageWidth, bannerHeight).fill(c.accent);
      if (logo) {
        // White card so any logo stays readable on the coloured band.
        doc.roundedRect(MARGIN, 18, 160, 64, 6).fill('#ffffff');
        drawImage(logo, MARGIN + 8, 22, { fit: [144, 56], align: 'center', valign: 'center' });
      }
      doc.font('Bold').fontSize(template.titleSize).fillColor(c.onAccent).text(t.title, MARGIN, 26, { width: W, align: 'right' });
      drawNumberLine(X, doc.y + 2, W, 'right', c.onAccent, c.onAccent);
      headerBottom = bannerHeight;
      break;
    }

    case 'centered': {
      let y = MARGIN;
      if (logo && drawImage(logo, X + (W - 160) / 2, y, { fit: [160, 52], align: 'center', valign: 'center' })) {
        y += 58;
      }
      doc.font('Bold').fontSize(template.titleSize).fillColor(c.accent).text(t.title, X, y, { width: W, align: 'center', characterSpacing: 2 });
      y = drawNumberLine(X, doc.y + 2, W, 'center', c.muted, c.text);
      if (layout.seller === 'header') {
        doc.font('Bold').fontSize(10).fillColor(c.text).text(invoice.seller.name, X, y + 6, { width: W, align: 'center' });
        doc.font('Regular').fontSize(7.5).fillColor(c.muted).text(sellerSummary(false), X + 30, doc.y + 1, { width: W - 60, align: 'center' });
        y = doc.y;
      }
      headerBottom = y + 8;
      hRule(headerBottom, X, RIGHT, c.accent);
      break;
    }

    case 'logoRight': {
      let logoBottom = MARGIN;
      if (logo && drawImage(logo, RIGHT - 160, MARGIN, { fit: [160, 70], align: 'right' })) {
        logoBottom = MARGIN + 70;
      }
      doc.font('Bold').fontSize(template.titleSize).fillColor(c.accent).text(t.title, X, MARGIN - 4, { width: W - 180, lineBreak: false });
      const numberBottom = drawNumberLine(X, MARGIN + template.titleSize + 4, W - 180, 'left', c.muted, c.text, 12);
      headerBottom = Math.max(logoBottom, numberBottom);
      break;
    }

    case 'letterhead': {
      let logoBottom = MARGIN;
      if (logo && drawImage(logo, X, MARGIN, { fit: [150, 64] })) {
        logoBottom = MARGIN + 64;
      }
      const colX = X + W * 0.42;
      const colW = W * 0.58;
      doc.font('Bold').fontSize(12).fillColor(c.accent).text(invoice.seller.name, colX, MARGIN, { width: colW, align: 'right' });
      doc.font('Regular').fontSize(8).fillColor(c.muted);
      for (const line of partyLines(invoice.seller, t)) {
        doc.text(line, colX, doc.y, { width: colW, align: 'right' });
      }
      const ruleY = Math.max(logoBottom, doc.y) + 10;
      hRule(ruleY, X, RIGHT, c.accent, 1.5);
      hRule(ruleY + 3, X, RIGHT, c.accent, 0.5);
      const titleY = ruleY + 16;
      doc.font('Bold').fontSize(template.titleSize).fillColor(c.text).text(t.title, X, titleY, { width: W / 2, lineBreak: false });
      drawNumberLine(X, titleY + template.titleSize * 0.35, W, 'right', c.muted, c.text, 12);
      headerBottom = titleY + template.titleSize + 4;
      break;
    }

    case 'compact': {
      let logoBottom = MARGIN;
      let textX = X;
      if (logo && drawImage(logo, X, MARGIN, { fit: [100, 48] })) {
        logoBottom = MARGIN + 48;
        textX = X + 112;
      }
      const textW = W * 0.62 - (textX - X);
      doc.font('Bold').fontSize(10).fillColor(c.text).text(invoice.seller.name, textX, MARGIN, { width: textW });
      doc.font('Regular').fontSize(7.5).fillColor(c.muted).text(sellerSummary(false), textX, doc.y + 1, { width: textW });
      const sellerBottom = doc.y;
      doc.font('Bold').fontSize(template.titleSize).fillColor(c.text).text(t.title, X, MARGIN - 2, { width: W, align: 'right' });
      const numberBottom = drawNumberLine(X, doc.y + 1, W, 'right', c.muted, c.text, 10);
      headerBottom = Math.max(logoBottom, sellerBottom, numberBottom) + 8;
      hRule(headerBottom, X, RIGHT, c.border, 1);
      break;
    }

    case 'sidebar': {
      const sx = 16;
      const sw = SIDEBAR_WIDTH - 32;
      let y = MARGIN;
      if (logo) {
        doc.roundedRect(sx, y, sw, 56, 6).fill('#ffffff');
        drawImage(logo, sx + 6, y + 4, { fit: [sw - 12, 48], align: 'center', valign: 'center' });
        y += 72;
      }
      doc.font('Bold').fontSize(template.titleSize).fillColor(c.onAccent).text(t.title, sx, y, { width: sw });
      doc.font('Regular').fontSize(8).fillColor(c.onAccent).fillOpacity(0.8).text(t.number, sx, doc.y + 2, { width: sw });
      doc.fillOpacity(1).font('Bold').fontSize(12).text(invoice.number, sx, doc.y + 1, { width: sw });
      y = doc.y + 18;
      for (const [label, value] of details) {
        doc.font('Regular').fontSize(7.5).fillColor(c.onAccent).fillOpacity(0.8).text(label, sx, y, { width: sw });
        doc.fillOpacity(1).font('Bold').fontSize(9.5).text(value, sx, doc.y + 1, { width: sw });
        y = doc.y + 8;
      }
      y += 10;
      doc.moveTo(sx, y).lineTo(sx + sw, y).lineWidth(0.6).strokeColor(c.onAccent).strokeOpacity(0.5).stroke().strokeOpacity(1);
      y += 12;
      doc.font('Bold').fontSize(8).fillColor(c.onAccent).fillOpacity(0.8).text(t.seller.toUpperCase(), sx, y, { width: sw, characterSpacing: 0.5 });
      doc.fillOpacity(1).font('Bold').fontSize(10).text(invoice.seller.name, sx, doc.y + 3, { width: sw });
      doc.font('Regular').fontSize(8);
      for (const line of partyLines(invoice.seller, t)) {
        doc.text(line, sx, doc.y + 1, { width: sw });
      }
      headerBottom = MARGIN - 20;
      break;
    }

    default: {
      // classic + stripe
      if (layout.header === 'stripe') {
        doc.rect(0, 0, pageWidth, 8).fill(c.accent);
      }
      if (logo && drawImage(logo, X, MARGIN, { fit: [160, 70] })) {
        headerBottom = MARGIN + 70;
      }
      const titleColor = layout.header === 'stripe' ? c.accent : c.text;
      doc.font('Bold').fontSize(template.titleSize).fillColor(titleColor).text(t.title, X, MARGIN, { width: W, align: 'right' });
      headerBottom = Math.max(headerBottom, drawNumberLine(X, doc.y + 2, W, 'right', c.muted, c.text));
    }
  }

  // ── Parties & dates ─────────────────────────────────────────────────────
  const top = headerBottom + 20;
  let y: number;

  switch (layout.parties) {
    case 'columns':
    case 'columnsSwapped': {
      const colW = (W - 20) / 2;
      const [first, second] =
        layout.parties === 'columns'
          ? ([[t.seller, invoice.seller], [t.buyer, invoice.buyer]] as const)
          : ([[t.buyer, invoice.buyer], [t.seller, invoice.seller]] as const);
      const bottom = Math.max(drawParty(first[0], first[1], X, top, colW), drawParty(second[0], second[1], X + colW + 20, top, colW));
      framePart(X, top, colW, bottom);
      framePart(X + colW + 20, top, colW, bottom);
      y = drawDetailsBar(X, bottom + 18, W);
      break;
    }

    case 'threeColumns': {
      const colW = (W - 30) / 3;
      const bottom = Math.max(
        drawParty(t.seller, invoice.seller, X, top, colW),
        drawParty(t.buyer, invoice.buyer, X + colW + 15, top, colW),
      );
      framePart(X, top, colW, bottom);
      framePart(X + colW + 15, top, colW, bottom);
      const listBottom = drawDetailsList(X + (colW + 15) * 2, top, colW);
      y = Math.max(bottom, listBottom);
      break;
    }

    case 'buyerWithDetails': {
      const buyerW = W * 0.52;
      const listX = X + W * 0.58;
      const buyerBottom = drawParty(t.buyer, invoice.buyer, X, top, buyerW);
      framePart(X, top, buyerW, buyerBottom);
      const listBottom = drawDetailsList(listX, top, RIGHT - listX);
      y = Math.max(buyerBottom, listBottom);
      break;
    }

    default: {
      // buyerOnly – the dates and seller live in the sidebar.
      const buyerW = W * 0.7;
      const bottom = drawParty(t.buyer, invoice.buyer, X, top, buyerW);
      framePart(X, top, buyerW, bottom);
      y = bottom;
    }
  }

  // ── Items table ─────────────────────────────────────────────────────────
  const fullTableWidth = COLUMNS.reduce((sum, col) => sum + col.width, 0);
  const narrow = W < fullTableWidth - 20;
  const cellPadding = narrow ? 3 : 4;
  // Narrow area (sidebar): keep the number columns readable and give the name column what is left.
  const NARROW_WIDTHS: Record<ColumnKey, number> = {
    index: 22,
    name: 0,
    unit: 26,
    quantity: 32,
    unitPrice: 50,
    netAmount: 52,
    vatRate: 30,
    vatAmount: 46,
    totalAmount: 56,
  };
  const narrowFixed = Object.values(NARROW_WIDTHS).reduce((a, b) => a + b, 0);
  const columns = narrow
    ? COLUMNS.map((col) => ({ ...col, width: col.key === 'name' ? W - narrowFixed : NARROW_WIDTHS[col.key] }))
    : COLUMNS.map((col) => ({ ...col, width: (col.width * W) / fullTableWidth }));
  const tableFont = narrow ? 7.5 : 8.5;
  const headerFont = narrow ? 6.5 : 7.5;
  y += 18;

  /** Vertical cell borders + outer frame for the "grid" table style. */
  const drawGrid = (rowTop: number, height: number) => {
    doc.lineWidth(0.5).strokeColor(c.border);
    doc.rect(X, rowTop, W, height).stroke();
    let x = X;
    for (const col of columns.slice(0, -1)) {
      x += col.width;
      doc.moveTo(x, rowTop).lineTo(x, rowTop + height).stroke();
    }
  };

  const drawTableHeader = () => {
    doc.font('Bold').fontSize(headerFont);
    const height =
      Math.max(...columns.map((col) => doc.heightOfString(t.columns[col.key], { width: col.width - cellPadding * 2 }))) + cellPadding * 2;
    const filled = style.table !== 'lined';
    if (filled) {
      doc.rect(X, y, W, height).fill(c.tableHeaderBg);
    }
    doc.fillColor(filled ? c.tableHeaderText : c.accent);
    let x = X;
    for (const col of columns) {
      doc.text(t.columns[col.key], x + cellPadding, y + cellPadding, { width: col.width - cellPadding * 2, align: col.align });
      x += col.width;
    }
    if (style.table === 'grid') {
      drawGrid(y, height);
    }
    y += height;
    if (style.table === 'lined') {
      hRule(y, X, RIGHT, c.accent, 1.2);
    } else if (style.table === 'shaded') {
      hRule(y, X, RIGHT, c.border);
    }
  };

  drawTableHeader();

  invoice.items.forEach((item, index) => {
    const values: Record<ColumnKey, string> = {
      index: `${index + 1}.`,
      name: item.name,
      unit: translateUnit(t, item.unit),
      quantity: qtyFormat.format(item.quantity),
      unitPrice: money(item.unitPrice),
      netAmount: money(item.netAmount),
      vatRate: `${qtyFormat.format(item.vatRate)}%`,
      vatAmount: money(item.vatAmount),
      totalAmount: money(item.totalAmount),
    };

    const nameWidth = columns[1]!.width - cellPadding * 2;
    doc.font('Regular').fontSize(tableFont);
    let rowHeight = doc.heightOfString(item.name, { width: nameWidth });
    if (item.description) {
      doc.fontSize(7);
      rowHeight += doc.heightOfString(item.description, { width: nameWidth }) + 2;
    }
    rowHeight += cellPadding * 2;

    if (y + rowHeight > bottomLimit()) {
      doc.addPage();
      y = MARGIN;
      drawTableHeader();
    }

    if (style.stripe && index % 2 === 1) {
      doc.rect(X, y, W, rowHeight).fill(style.stripe);
    }

    let x = X;
    for (const col of columns) {
      const opts = { width: col.width - cellPadding * 2, align: col.align };
      doc.font(col.key === 'totalAmount' ? 'Bold' : 'Regular').fontSize(tableFont).fillColor(c.text);
      doc.text(values[col.key], x + cellPadding, y + cellPadding, opts);
      if (col.key === 'name' && item.description) {
        doc.font('Regular').fontSize(7).fillColor(c.muted).text(item.description, opts);
      }
      x += col.width;
    }

    if (style.table === 'grid') {
      drawGrid(y, rowHeight);
    }
    y += rowHeight;
    if (style.table !== 'grid') {
      hRule(y, X, RIGHT, c.border, 0.5);
    }
  });

  // ── Totals (+ payment details beside them) ──────────────────────────────
  const breakdown = vatBreakdown(invoice.items);
  const totalsRows: [string, string][] = [
    [t.subtotal, `${money(invoice.subtotal)} ${currency}`],
    ...breakdown.map((g): [string, string] => [t.vatGroup(qtyFormat.format(g.rate), money(g.base)), `${money(g.vat)} ${currency}`]),
    [t.vatTotal, `${money(invoice.vatTotal)} ${currency}`],
  ];
  const fullWidthTotals = layout.totals === 'fullWidth';
  const totalsWidth = fullWidthTotals ? W : Math.min(260, W * 0.66);
  const totalsX = RIGHT - totalsWidth;
  const amountBoxHeight = fullWidthTotals ? 34 : 26;
  const totalsHeight = totalsRows.length * 16 + amountBoxHeight + 4;

  const paymentLines = [
    invoice.seller.bankAccount && `${t.bankAccount}: ${invoice.seller.bankAccount}${invoice.seller.bankName ? ` (${invoice.seller.bankName})` : ''}`,
    `${t.reference}: ${invoice.number}`,
  ].filter(Boolean) as string[];
  const besideWidth = W - totalsWidth - 24;
  const paymentBeside = layout.paymentBesideTotals && !fullWidthTotals && besideWidth > 120;

  y += 14;
  if (y + totalsHeight > bottomLimit()) {
    doc.addPage();
    y = MARGIN;
  }

  let besideBottom = y;
  if (paymentBeside) {
    sectionTitle(t.paymentInfo, X, y, besideWidth);
    doc.font('Regular').fontSize(8.5).fillColor(c.text).text(paymentLines.join('\n'), X, doc.y + 3, { width: besideWidth });
    besideBottom = doc.y;
  }

  const valueWidth = fullWidthTotals ? 160 : 92;
  for (const [label, value] of totalsRows) {
    doc.font('Regular').fontSize(8.5).fillColor(c.muted).text(label, totalsX, y, { width: totalsWidth - valueWidth });
    doc.fillColor(c.text).text(value, RIGHT - valueWidth, y, { width: valueWidth, align: 'right' });
    y += 16;
  }

  let amountColor = c.totalText;
  if (style.totals === 'filled') {
    doc.rect(totalsX, y, totalsWidth, amountBoxHeight).fill(c.totalBg);
  } else if (style.totals === 'outlined') {
    doc.roundedRect(totalsX, y, totalsWidth, amountBoxHeight, 4).lineWidth(1.2).strokeColor(c.accent).stroke();
    amountColor = c.accent;
  } else {
    hRule(y, totalsX, RIGHT, c.accent, 1.2);
    hRule(y + amountBoxHeight, totalsX, RIGHT, c.accent, 1.2);
    hRule(y + amountBoxHeight + 2, totalsX, RIGHT, c.accent, 1.2);
    amountColor = c.accent;
  }
  const amountSize = fullWidthTotals ? 13 : 10;
  const amountTextY = y + (amountBoxHeight - amountSize) / 2;
  const amountText = `${money(invoice.total)} ${currency}`;
  doc.font('Bold').fontSize(amountSize).fillColor(amountColor);
  const amountWidth = doc.widthOfString(amountText) + 2;
  doc.text(t.amountDue, totalsX + 10, amountTextY, { width: totalsWidth - amountWidth - 30, lineBreak: false, ellipsis: true });
  doc.text(amountText, RIGHT - 10 - amountWidth, amountTextY, { width: amountWidth, align: 'right', lineBreak: false });
  y = Math.max(y + amountBoxHeight, besideBottom) + 20;

  // ── Payment info (if not beside the totals) & notes ────────────────────
  const writeBlock = (title: string, text: string) => {
    doc.font('Regular').fontSize(8.5);
    const height = doc.heightOfString(text, { width: W }) + 16;
    if (y + height > bottomLimit()) {
      doc.addPage();
      y = MARGIN;
    }
    sectionTitle(title, X, y, W);
    doc.font('Regular').fontSize(8.5).fillColor(c.text).text(text, X, doc.y + 2, { width: W });
    y = doc.y + 12;
  };

  if (!paymentBeside) {
    writeBlock(t.paymentInfo, paymentLines.join('\n'));
  }
  if (invoice.notes) {
    writeBlock(t.notes, invoice.notes);
  }

  // ── Signature + stamps at the bottom of the last page ──────────────────
  const stampAreaHeight = 95;
  // The stamp area sits at the bottom of the page; only add a page if the text above would run into it.
  if (y + stampAreaHeight + 4 > bottomLimit()) {
    doc.addPage();
  }
  const stampTop = bottomLimit() - stampAreaHeight;
  const signatureWidth = 160;
  const signatureX = layout.signature === 'left' ? X : layout.signature === 'right' ? RIGHT - signatureWidth : X + (W - signatureWidth) / 2;

  if (invoice.issuedBy) {
    doc.font('Regular').fontSize(9.5).fillColor(c.text);
    doc.text(invoice.issuedBy, signatureX, stampTop + stampAreaHeight - 28, {
      width: signatureWidth,
      align: 'center',
      lineBreak: false,
      ellipsis: true,
    });
  }
  doc.font('Regular').fontSize(8).fillColor(c.muted);
  doc.text(t.issuedBy, signatureX, stampTop + stampAreaHeight - 10, { width: signatureWidth, align: 'center' });
  hRule(stampTop + stampAreaHeight - 14, signatureX, signatureX + signatureWidth, c.muted, 0.6);

  // Stamps fill the side opposite the signature line.
  const stampWidth = 120;
  const stampGap = 12;
  if (layout.signature === 'right') {
    let stampX = X;
    for (const stamp of stamps) {
      if (stampX + stampWidth > signatureX - 20) break;
      if (drawImage(stamp, stampX, stampTop, { fit: [stampWidth, stampAreaHeight], align: 'center', valign: 'bottom' })) {
        stampX += stampWidth + stampGap;
      }
    }
  } else {
    let stampX = RIGHT - stampWidth;
    for (const stamp of stamps) {
      if (stampX < signatureX + signatureWidth + 20) break;
      if (drawImage(stamp, stampX, stampTop, { fit: [stampWidth, stampAreaHeight], align: 'center', valign: 'bottom' })) {
        stampX -= stampWidth + stampGap;
      }
    }
  }

  // ── Footer: seller details (some templates) + page numbers ─────────────
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0;
    const pageY = pageHeight - MARGIN - 10;

    if (layout.seller === 'footer') {
      const footerTop = pageHeight - MARGIN - footerReserve + 10;
      hRule(footerTop, X, RIGHT, c.accent, 1);
      doc.font('Bold').fontSize(8).fillColor(c.text).text(invoice.seller.name, X, footerTop + 6, { width: W, lineBreak: false });
      doc.font('Regular').fontSize(7).fillColor(c.muted).text(sellerSummary(true), X, footerTop + 17, { width: W, height: 18, ellipsis: true });
      doc.font('Regular').fontSize(7.5).fillColor(c.muted);
      doc.text(t.page(i + 1, range.count), X, pageY, { width: W, align: 'right', lineBreak: false });
    } else {
      doc.font('Regular').fontSize(7.5).fillColor(c.muted);
      doc.text(`${invoice.seller.name} · ${t.documentName} ${invoice.number}`, X, pageY, { width: W / 2, lineBreak: false });
      doc.text(t.page(i + 1, range.count), X + W / 2, pageY, { width: W / 2, align: 'right', lineBreak: false });
    }
  }

  doc.end();
  return finished;
};

/** PDF of a stored invoice, using the company's chosen template. */
export const generateInvoicePdf = async (invoice: PdfInvoice, company: CompanyDocument, language: InvoiceLanguage = 'sr') =>
  renderInvoicePdf(invoice, await loadImages(company, invoice.stampIds ?? []), getInvoiceTemplate(company.invoiceTemplate), language);

/** File name safe for Content-Disposition, e.g. "Faktura-INV-7-2026.pdf" / "Rechnung-INV-7-2026.pdf". */
export const invoiceFileName = (invoice: { number: string }, language: InvoiceLanguage = 'sr') =>
  `${PDF_LABELS[language].fileName}-${invoice.number.replace(/[^\w.-]+/g, '-')}.pdf`;
