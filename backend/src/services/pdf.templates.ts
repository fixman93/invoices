/**
 * Invoice PDF templates. Each company picks one in its settings; the PDF renderer
 * (pdf.service.ts) reads only these values, so a new template is just a new entry here
 * (plus its id in the frontend list and a preview image).
 *
 * `layout` decides WHERE things go, `style` HOW they are drawn, `colors` the palette.
 */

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
] as const;
export type InvoiceTemplateId = (typeof INVOICE_TEMPLATE_IDS)[number];

export interface InvoiceTemplate {
  /** Font files from the dejavu-fonts-ttf package – all cover č, ć, đ, š, ž. */
  fonts: { regular: string; bold: string };
  /** Size of the "FAKTURA" title. */
  titleSize: number;
  layout: {
    /**
     * classic    – logo left, title + number right
     * logoRight  – title + number left, logo right
     * centered   – logo, title and number centred, rule underneath
     * banner     – full-width coloured band: logo card left, title right
     * stripe     – thin coloured band on the top edge + classic
     * letterhead – memo style: logo left, seller details right, then a title row
     * compact    – one row: small logo, seller summary, title right
     * sidebar    – coloured column on the left with logo, title, dates and seller
     */
    header: 'classic' | 'logoRight' | 'centered' | 'banner' | 'stripe' | 'letterhead' | 'compact' | 'sidebar';
    /**
     * columns          – seller | buyer, dates as a bar below
     * columnsSwapped   – buyer | seller, dates as a bar below
     * buyerWithDetails – buyer left, dates as a list on the right
     * threeColumns     – seller | buyer | dates list
     * buyerOnly        – just the buyer (dates are in the sidebar)
     */
    parties: 'columns' | 'columnsSwapped' | 'buyerWithDetails' | 'threeColumns' | 'buyerOnly';
    /** Where the seller's details are printed when they are not one of the party blocks. */
    seller: 'parties' | 'header' | 'footer';
    /** Totals on the right side, or across the full width. */
    totals: 'right' | 'fullWidth';
    /** Payment details to the left of the totals instead of below them. */
    paymentBesideTotals: boolean;
    /** Position of the "Fakturu izdao" line; stamps fill the remaining space. */
    signature: 'left' | 'center' | 'right';
  };
  style: {
    /** Party blocks: plain text, a rounded frame, or a coloured bar on the left. */
    parties: 'plain' | 'boxed' | 'accentBar';
    /** Dates bar / list: filled panel, outlined box, or rules above and below. */
    details: 'bar' | 'outlined' | 'lines';
    /** Items table: filled header, header as coloured text over a thick rule, or full grid. */
    table: 'shaded' | 'lined' | 'grid';
    /** Alternate row background (null = no stripes). */
    stripe: string | null;
    /** "Ukupno za uplatu": filled box, outlined box, or bold text between rules. */
    totals: 'filled' | 'outlined' | 'rule';
  };
  colors: {
    text: string;
    muted: string;
    border: string;
    /** Main template colour: banner, sidebar, rules, outlines. */
    accent: string;
    /** Text drawn on top of `accent` (banner, sidebar). */
    onAccent: string;
    /** Section titles ("IZDAVALAC", "KUPAC", …). */
    label: string;
    /** Background of the dates panel. */
    panel: string;
    tableHeaderBg: string;
    tableHeaderText: string;
    totalBg: string;
    totalText: string;
  };
}

const SANS = { regular: 'DejaVuSans.ttf', bold: 'DejaVuSans-Bold.ttf' };
const SERIF = { regular: 'DejaVuSerif.ttf', bold: 'DejaVuSerif-Bold.ttf' };
const CONDENSED = { regular: 'DejaVuSansCondensed.ttf', bold: 'DejaVuSansCondensed-Bold.ttf' };

export const INVOICE_TEMPLATES: Record<InvoiceTemplateId, InvoiceTemplate> = {
  /** 1. Klasični – the original layout: seller | buyer, dates bar, totals right. */
  classic: {
    fonts: SANS,
    titleSize: 22,
    layout: { header: 'classic', parties: 'columns', seller: 'parties', totals: 'right', paymentBesideTotals: false, signature: 'left' },
    style: { parties: 'plain', details: 'bar', table: 'shaded', stripe: null, totals: 'filled' },
    colors: {
      text: '#1f2937',
      muted: '#6b7280',
      border: '#d1d5db',
      accent: '#1f2937',
      onAccent: '#ffffff',
      label: '#6b7280',
      panel: '#f3f4f6',
      tableHeaderBg: '#f3f4f6',
      tableHeaderText: '#1f2937',
      totalBg: '#1f2937',
      totalText: '#ffffff',
    },
  },

  /** 2. Moderni – blue banner; buyer with a dates list beside it; seller in the footer. */
  modern: {
    fonts: SANS,
    titleSize: 24,
    layout: { header: 'banner', parties: 'buyerWithDetails', seller: 'footer', totals: 'right', paymentBesideTotals: true, signature: 'right' },
    style: { parties: 'plain', details: 'bar', table: 'shaded', stripe: '#eff6ff', totals: 'filled' },
    colors: {
      text: '#0f172a',
      muted: '#64748b',
      border: '#cbd5e1',
      accent: '#2563eb',
      onAccent: '#ffffff',
      label: '#2563eb',
      panel: '#eff6ff',
      tableHeaderBg: '#2563eb',
      tableHeaderText: '#ffffff',
      totalBg: '#2563eb',
      totalText: '#ffffff',
    },
  },

  /** 3. Minimalistički – title left / logo right, buyer first, full-width totals, no fills. */
  minimal: {
    fonts: SANS,
    titleSize: 26,
    layout: { header: 'logoRight', parties: 'columnsSwapped', seller: 'parties', totals: 'fullWidth', paymentBesideTotals: false, signature: 'center' },
    style: { parties: 'plain', details: 'lines', table: 'lined', stripe: null, totals: 'rule' },
    colors: {
      text: '#111827',
      muted: '#9ca3af',
      border: '#e5e7eb',
      accent: '#111827',
      onAccent: '#ffffff',
      label: '#9ca3af',
      panel: '#ffffff',
      tableHeaderBg: '#ffffff',
      tableHeaderText: '#111827',
      totalBg: '#ffffff',
      totalText: '#111827',
    },
  },

  /** 4. Elegantni – serif, centred header with the seller under the title; buyer + dates list. */
  elegant: {
    fonts: SERIF,
    titleSize: 26,
    layout: { header: 'centered', parties: 'buyerWithDetails', seller: 'header', totals: 'right', paymentBesideTotals: false, signature: 'right' },
    style: { parties: 'plain', details: 'lines', table: 'lined', stripe: null, totals: 'rule' },
    colors: {
      text: '#292524',
      muted: '#78716c',
      border: '#e7e5e4',
      accent: '#a16207',
      onAccent: '#ffffff',
      label: '#a16207',
      panel: '#ffffff',
      tableHeaderBg: '#ffffff',
      tableHeaderText: '#a16207',
      totalBg: '#ffffff',
      totalText: '#a16207',
    },
  },

  /** 5. Korporativni – navy banner, three framed columns (seller | buyer | dates), grid table. */
  corporate: {
    fonts: SANS,
    titleSize: 22,
    layout: { header: 'banner', parties: 'threeColumns', seller: 'parties', totals: 'right', paymentBesideTotals: true, signature: 'left' },
    style: { parties: 'boxed', details: 'outlined', table: 'grid', stripe: null, totals: 'filled' },
    colors: {
      text: '#1e293b',
      muted: '#64748b',
      border: '#cbd5e1',
      accent: '#1e3a5f',
      onAccent: '#ffffff',
      label: '#1e3a5f',
      panel: '#f1f5f9',
      tableHeaderBg: '#1e3a5f',
      tableHeaderText: '#ffffff',
      totalBg: '#1e3a5f',
      totalText: '#ffffff',
    },
  },

  /** 6. Smaragdni – green sidebar with logo, title, dates and seller; buyer and items on the right. */
  emerald: {
    fonts: SANS,
    titleSize: 22,
    layout: { header: 'sidebar', parties: 'buyerOnly', seller: 'header', totals: 'right', paymentBesideTotals: false, signature: 'right' },
    style: { parties: 'accentBar', details: 'bar', table: 'shaded', stripe: '#f0fdf4', totals: 'filled' },
    colors: {
      text: '#1f2937',
      muted: '#6b7280',
      border: '#a7f3d0',
      accent: '#047857',
      onAccent: '#ffffff',
      label: '#047857',
      panel: '#ecfdf5',
      tableHeaderBg: '#d1fae5',
      tableHeaderText: '#065f46',
      totalBg: '#047857',
      totalText: '#ffffff',
    },
  },

  /** 7. Upečatljivi – huge title left, buyer + dates, black full-width total, seller in the footer. */
  bold: {
    fonts: SANS,
    titleSize: 40,
    layout: { header: 'logoRight', parties: 'buyerWithDetails', seller: 'footer', totals: 'fullWidth', paymentBesideTotals: false, signature: 'left' },
    style: { parties: 'accentBar', details: 'outlined', table: 'shaded', stripe: '#f4f4f5', totals: 'filled' },
    colors: {
      text: '#09090b',
      muted: '#71717a',
      border: '#d4d4d8',
      accent: '#09090b',
      onAccent: '#ffffff',
      label: '#09090b',
      panel: '#f4f4f5',
      tableHeaderBg: '#09090b',
      tableHeaderText: '#ffffff',
      totalBg: '#09090b',
      totalText: '#ffffff',
    },
  },

  /** 8. Topli – orange top stripe, buyer | seller, payment details beside an outlined total. */
  warm: {
    fonts: SANS,
    titleSize: 22,
    layout: { header: 'stripe', parties: 'columnsSwapped', seller: 'parties', totals: 'right', paymentBesideTotals: true, signature: 'right' },
    style: { parties: 'accentBar', details: 'lines', table: 'lined', stripe: null, totals: 'outlined' },
    colors: {
      text: '#292524',
      muted: '#78716c',
      border: '#e7e5e4',
      accent: '#c2410c',
      onAccent: '#ffffff',
      label: '#c2410c',
      panel: '#fff7ed',
      tableHeaderBg: '#ffffff',
      tableHeaderText: '#c2410c',
      totalBg: '#ffffff',
      totalText: '#c2410c',
    },
  },

  /** 9. Kompaktni – condensed one-row header with seller, buyer + dates, grid table; most items per page. */
  compact: {
    fonts: CONDENSED,
    titleSize: 20,
    layout: { header: 'compact', parties: 'buyerWithDetails', seller: 'header', totals: 'right', paymentBesideTotals: true, signature: 'left' },
    style: { parties: 'boxed', details: 'outlined', table: 'grid', stripe: null, totals: 'filled' },
    colors: {
      text: '#1f2937',
      muted: '#6b7280',
      border: '#9ca3af',
      accent: '#374151',
      onAccent: '#ffffff',
      label: '#374151',
      panel: '#f3f4f6',
      tableHeaderBg: '#e5e7eb',
      tableHeaderText: '#111827',
      totalBg: '#374151',
      totalText: '#ffffff',
    },
  },

  /** 10. Bordo – serif letterhead (logo left, seller right), framed buyer + dates, full-width total. */
  burgundy: {
    fonts: SERIF,
    titleSize: 24,
    layout: { header: 'letterhead', parties: 'buyerWithDetails', seller: 'header', totals: 'fullWidth', paymentBesideTotals: false, signature: 'center' },
    style: { parties: 'boxed', details: 'bar', table: 'shaded', stripe: '#fdf6f6', totals: 'filled' },
    colors: {
      text: '#1c1917',
      muted: '#78716c',
      border: '#e7d4d4',
      accent: '#7f1d1d',
      onAccent: '#ffffff',
      label: '#7f1d1d',
      panel: '#fdf2f2',
      tableHeaderBg: '#7f1d1d',
      tableHeaderText: '#ffffff',
      totalBg: '#7f1d1d',
      totalText: '#ffffff',
    },
  },
};

export const isInvoiceTemplateId = (value: unknown): value is InvoiceTemplateId =>
  typeof value === 'string' && (INVOICE_TEMPLATE_IDS as readonly string[]).includes(value);

export const getInvoiceTemplate = (id: unknown): InvoiceTemplate => INVOICE_TEMPLATES[isInvoiceTemplateId(id) ? id : 'classic'];
