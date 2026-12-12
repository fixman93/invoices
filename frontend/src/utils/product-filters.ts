import type { ProductFilters } from '@/hooks/useProductFilters'
import type { Product } from '@/types/models'

/** Lower-case and strip diacritics, so "cokolada" finds "Čokolada". */
export const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'dj')

const collator = new Intl.Collator('sr-Latn', { sensitivity: 'base', numeric: true })

export const effectiveVatRate = (product: Product, companyVatRate: number) => product.vatRate ?? companyVatRate

export const filterProducts = (products: Product[], filters: ProductFilters, companyVatRate: number): Product[] => {
  const terms = normalize(filters.q.trim()).split(/\s+/).filter(Boolean)
  const min = filters.minPrice === '' ? null : Number(filters.minPrice)
  const max = filters.maxPrice === '' ? null : Number(filters.maxPrice)

  const result = products.filter((p) => {
    if (filters.category === 'none' && p.category !== null) return false
    if (filters.category !== 'all' && filters.category !== 'none' && p.category !== filters.category) return false
    if (min !== null && !Number.isNaN(min) && p.price < min) return false
    if (max !== null && !Number.isNaN(max) && p.price > max) return false
    if (filters.vat !== '' && String(effectiveVatRate(p, companyVatRate)) !== filters.vat) return false
    if (filters.unit !== '' && p.unit !== filters.unit) return false
    if (terms.length) {
      const haystack = normalize(`${p.name} ${p.code} ${p.description}`)
      if (!terms.every((term) => haystack.includes(term))) return false
    }
    return true
  })

  const byName = (a: Product, b: Product) => collator.compare(a.name, b.name)
  const sorters: Record<ProductFilters['sort'], (a: Product, b: Product) => number> = {
    name: byName,
    'name-desc': (a, b) => byName(b, a),
    'price-asc': (a, b) => a.price - b.price || byName(a, b),
    'price-desc': (a, b) => b.price - a.price || byName(a, b),
    newest: (a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
  }
  return result.sort(sorters[filters.sort])
}
