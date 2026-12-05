import type { InvoiceTemplateId } from '@/types/models'

/** Mirrors backend/src/services/pdf.templates.ts – preview images live in public/invoice-templates. */
export const INVOICE_TEMPLATE_OPTIONS: { id: InvoiceTemplateId; name: string; description: string }[] = [
  { id: 'classic', name: 'Klasični', description: 'Logo lijevo, naslov desno; izdavalac i kupac jedan pored drugog, datumi u traci.' },
  { id: 'modern', name: 'Moderni', description: 'Plava traka; kupac sa listom datuma pored; podaci za plaćanje pored iznosa; izdavalac u podnožju.' },
  { id: 'minimal', name: 'Minimalistički', description: 'Naslov lijevo, logo desno; kupac prvi; ukupan iznos preko cijele širine; potpis u sredini.' },
  { id: 'elegant', name: 'Elegantni', description: 'Serifni font; centrirano zaglavlje sa izdavaocem ispod naslova; zlatne linije.' },
  { id: 'corporate', name: 'Korporativni', description: 'Tamna traka; tri uokvirene kolone – izdavalac, kupac, datumi; tabela sa mrežom.' },
  { id: 'emerald', name: 'Smaragdni', description: 'Zelena bočna kolona sa logom, naslovom, datumima i izdavaocem; stavke desno.' },
  { id: 'bold', name: 'Upečatljivi', description: 'Ogroman naslov; kupac i datumi; crna traka sa iznosom preko cijele širine; izdavalac u podnožju.' },
  { id: 'warm', name: 'Topli', description: 'Narandžasta linija na vrhu; kupac pa izdavalac; plaćanje pored uokvirenog iznosa.' },
  { id: 'compact', name: 'Kompaktni', description: 'Zaglavlje u jednom redu sa izdavaocem; uži font i mreža – najviše stavki po strani.' },
  { id: 'burgundy', name: 'Bordo', description: 'Memorandum: logo lijevo, izdavalac desno; uokviren kupac; iznos preko cijele širine.' },
]

export const templatePreviewImage = (id: InvoiceTemplateId) => `/invoice-templates/${id}.png`
