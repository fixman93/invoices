export const INVOICE_LANGUAGES = ['sr', 'sl', 'de'] as const;
export type InvoiceLanguage = (typeof INVOICE_LANGUAGES)[number];

export interface PdfLabels {
  title: string;
  /** Used in the footer and PDF metadata. */
  documentName: string;
  /** ASCII-only, for the download file name, e.g. "Faktura-F-1-2026.pdf". */
  fileName: string;
  number: string;
  seller: string;
  buyer: string;
  taxId: string;
  registrationNumber: string;
  vatNumber: string;
  phone: string;
  email: string;
  issueDate: string;
  serviceDate: string;
  dueDate: string;
  placeOfIssue: string;
  placeOfWork: string;
  currency: string;
  columns: {
    index: string;
    name: string;
    unit: string;
    quantity: string;
    unitPrice: string;
    netAmount: string;
    vatRate: string;
    vatAmount: string;
    totalAmount: string;
  };
  subtotal: string;
  vatGroup: (rate: string, base: string) => string;
  vatTotal: string;
  amountDue: string;
  paymentInfo: string;
  bankAccount: string;
  reference: string;
  notes: string;
  issuedBy: string;
  page: (current: number, total: number) => string;
  /** Translations of common units; anything else is printed as entered. */
  units: Record<string, string>;
}

export const PDF_LABELS: Record<InvoiceLanguage, PdfLabels> = {
  sr: {
    title: 'FAKTURA',
    documentName: 'Faktura',
    fileName: 'Faktura',
    number: 'Broj',
    seller: 'Izdavalac',
    buyer: 'Kupac',
    taxId: 'PIB',
    registrationNumber: 'Matični broj',
    vatNumber: 'PDV broj',
    phone: 'Tel',
    email: 'Email',
    issueDate: 'Datum izdavanja',
    serviceDate: 'Datum prometa',
    dueDate: 'Rok plaćanja',
    placeOfIssue: 'Mjesto izdavanja',
    placeOfWork: 'Mjesto rada',
    currency: 'Valuta',
    columns: {
      index: 'R.br.',
      name: 'Naziv',
      unit: 'Jed.',
      quantity: 'Kol.',
      unitPrice: 'Cijena po jed.',
      netAmount: 'Iznos bez PDV',
      vatRate: 'PDV %',
      vatAmount: 'Iznos PDV',
      totalAmount: 'Ukupno',
    },
    subtotal: 'Ukupno bez PDV-a',
    vatGroup: (rate, base) => `PDV ${rate}% (osnovica ${base})`,
    vatTotal: 'Ukupan PDV',
    amountDue: 'UKUPNO ZA UPLATU',
    paymentInfo: 'Podaci za plaćanje',
    bankAccount: 'Žiro račun',
    reference: 'Poziv na broj',
    notes: 'Napomena',
    issuedBy: 'Fakturu izdao',
    page: (current, total) => `Strana ${current} od ${total}`,
    units: {},
  },
  sl: {
    title: 'RAČUN',
    documentName: 'Račun',
    fileName: 'Racun',
    number: 'Številka',
    seller: 'Izdajatelj',
    buyer: 'Kupec',
    taxId: 'Davčna številka',
    registrationNumber: 'Matična številka',
    vatNumber: 'ID za DDV',
    phone: 'Tel.',
    email: 'E-pošta',
    issueDate: 'Datum izdaje',
    serviceDate: 'Datum opravljene storitve',
    dueDate: 'Rok plačila',
    placeOfIssue: 'Kraj izdaje',
    placeOfWork: 'Kraj opravljanja dela',
    currency: 'Valuta',
    columns: {
      index: 'Zap. št.',
      name: 'Naziv',
      unit: 'EM',
      quantity: 'Kol.',
      unitPrice: 'Cena na enoto',
      netAmount: 'Znesek brez DDV',
      vatRate: 'DDV %',
      vatAmount: 'Znesek DDV',
      totalAmount: 'Skupaj',
    },
    subtotal: 'Skupaj brez DDV',
    vatGroup: (rate, base) => `DDV ${rate}% (osnova ${base})`,
    vatTotal: 'Skupaj DDV',
    amountDue: 'ZA PLAČILO',
    paymentInfo: 'Podatki za plačilo',
    bankAccount: 'TRR',
    reference: 'Sklic',
    notes: 'Opomba',
    issuedBy: 'Račun izdal',
    page: (current, total) => `Stran ${current} od ${total}`,
    units: { kom: 'kos', sat: 'ura', h: 'ura', dan: 'dan', mj: 'mes.', mjesec: 'mesec' },
  },
  de: {
    title: 'RECHNUNG',
    documentName: 'Rechnung',
    fileName: 'Rechnung',
    number: 'Rechnungsnr.',
    seller: 'Rechnungssteller',
    buyer: 'Rechnungsempfänger',
    taxId: 'Steuernummer',
    registrationNumber: 'Registernummer',
    vatNumber: 'USt-IdNr.',
    phone: 'Tel.',
    email: 'E-Mail',
    issueDate: 'Rechnungsdatum',
    serviceDate: 'Leistungsdatum',
    dueDate: 'Fällig am',
    placeOfIssue: 'Ausstellungsort',
    placeOfWork: 'Leistungsort',
    currency: 'Währung',
    columns: {
      index: 'Pos.',
      name: 'Bezeichnung',
      unit: 'Einh.',
      quantity: 'Menge',
      unitPrice: 'Einzelpreis',
      netAmount: 'Netto',
      vatRate: 'USt. %',
      vatAmount: 'USt.',
      totalAmount: 'Gesamt',
    },
    subtotal: 'Summe netto',
    vatGroup: (rate, base) => `USt. ${rate}% (Basis ${base})`,
    vatTotal: 'Summe USt.',
    amountDue: 'GESAMTBETRAG',
    paymentInfo: 'Zahlungsinformationen',
    bankAccount: 'Bankverbindung',
    reference: 'Verwendungszweck',
    notes: 'Anmerkung',
    issuedBy: 'Rechnung ausgestellt von',
    page: (current, total) => `Seite ${current} von ${total}`,
    units: { kom: 'Stk.', sat: 'Std.', h: 'Std.', dan: 'Tag', mj: 'Mon.', mjesec: 'Monat' },
  },
};

export const translateUnit = (labels: PdfLabels, unit: string) => labels.units[unit.trim().toLowerCase()] ?? unit;
