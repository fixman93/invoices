import { useSearchParams } from 'react-router-dom'

export const PRODUCT_SORTS = {
  name: 'Naziv A–Ž',
  'name-desc': 'Naziv Ž–A',
  'price-asc': 'Cijena: od najniže',
  'price-desc': 'Cijena: od najviše',
  newest: 'Najnovije dodato',
} as const
export type ProductSort = keyof typeof PRODUCT_SORTS

export interface ProductFilters {
  /** 'all' | 'none' (uncategorised) | category id */
  category: string
  q: string
  /** Net price range, as typed (empty = no limit). */
  minPrice: string
  maxPrice: string
  /** Effective VAT rate as a string, '' = any. */
  vat: string
  /** Unit of measure, '' = any. */
  unit: string
  sort: ProductSort
}

const DEFAULTS: ProductFilters = { category: 'all', q: '', minPrice: '', maxPrice: '', vat: '', unit: '', sort: 'name' }
const PARAM: Record<keyof ProductFilters, string> = {
  category: 'kategorija',
  q: 'q',
  minPrice: 'od',
  maxPrice: 'do',
  vat: 'pdv',
  unit: 'jed',
  sort: 'sort',
}

/** Product list filters stored in the URL, so they survive a refresh and the back button. */
export const useProductFilters = () => {
  const [params, setParams] = useSearchParams()

  const sortParam = params.get(PARAM.sort) ?? ''
  const filters: ProductFilters = {
    category: params.get(PARAM.category) || DEFAULTS.category,
    q: params.get(PARAM.q) ?? '',
    minPrice: params.get(PARAM.minPrice) ?? '',
    maxPrice: params.get(PARAM.maxPrice) ?? '',
    vat: params.get(PARAM.vat) ?? '',
    unit: params.get(PARAM.unit) ?? '',
    sort: sortParam in PRODUCT_SORTS ? (sortParam as ProductSort) : DEFAULTS.sort,
  }

  const setFilters = (patch: Partial<ProductFilters>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(patch) as [keyof ProductFilters, string][]) {
          if (!value || value === DEFAULTS[key]) next.delete(PARAM[key])
          else next.set(PARAM[key], value)
        }
        return next
      },
      { replace: true },
    )

  /** Number of active filters in the "Filteri" panel (search and category are shown separately). */
  const advancedCount = [filters.minPrice, filters.maxPrice, filters.vat, filters.unit].filter(Boolean).length

  const clearAdvanced = () => setFilters({ minPrice: '', maxPrice: '', vat: '', unit: '' })
  const clearAll = () => setFilters({ q: '', minPrice: '', maxPrice: '', vat: '', unit: '' })

  return { filters, setFilters, advancedCount, clearAdvanced, clearAll }
}
