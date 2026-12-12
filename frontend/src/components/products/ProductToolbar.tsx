import { ArrowUpDown, Pencil, Search, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { CategoryBadge } from '@/components/categories/CategoryBadge'
import { CategoryDialog } from '@/components/categories/CategoryDialog'
import { DeleteCategoryDialog } from '@/components/categories/DeleteCategoryDialog'
import { FormField } from '@/components/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PRODUCT_SORTS, type ProductFilters, type ProductSort } from '@/hooks/useProductFilters'
import type { Category } from '@/types/models'
import { cn } from '@/utils/cn'
import { formatNumber } from '@/utils/format'

const ANY = '__any__'

interface ProductToolbarProps {
  companyId: string
  /** Admin view – no renaming / deleting categories. */
  readOnly?: boolean
  currency: string
  filters: ProductFilters
  setFilters: (patch: Partial<ProductFilters>) => void
  advancedCount: number
  clearAdvanced: () => void
  vatOptions: number[]
  unitOptions: string[]
  activeCategory: Category | null
  categories: Category[]
  onCategoryDeleted: () => void
}

export const ProductToolbar = ({
  companyId,
  readOnly = false,
  currency,
  filters,
  setFilters,
  advancedCount,
  clearAdvanced,
  vatOptions,
  unitOptions,
  activeCategory,
  categories,
  onCategoryDeleted,
}: ProductToolbarProps) => {
  const [showFilters, setShowFilters] = useState(advancedCount > 0)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  return (
    <div className="space-y-3">
      {activeCategory && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CategoryBadge category={activeCategory} className="px-3 py-1 text-sm" />
          <div className={readOnly ? 'hidden' : 'flex gap-1'}>
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              <Pencil />
              Preimenuj / boja
            </Button>
            <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleting(true)}>
              <Trash2 />
              Obriši kategoriju
            </Button>
          </div>
          <CategoryDialog companyId={companyId} category={activeCategory} open={editing} onOpenChange={setEditing} />
          <DeleteCategoryDialog
            companyId={companyId}
            category={activeCategory}
            categories={categories}
            open={deleting}
            onOpenChange={setDeleting}
            onDeleted={onCategoryDeleted}
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Pretraga proizvoda"
            placeholder="Pretraži po nazivu, šifri ili opisu…"
            value={filters.q}
            onChange={(e) => setFilters({ q: e.target.value })}
            className="pr-8 pl-8"
          />
          {filters.q && (
            <button
              type="button"
              aria-label="Obriši pretragu"
              onClick={() => setFilters({ q: '' })}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <Select value={filters.sort} onValueChange={(sort) => setFilters({ sort: sort as ProductSort })}>
          <SelectTrigger className="w-48" aria-label="Sortiranje">
            <ArrowUpDown className="text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.entries(PRODUCT_SORTS) as [ProductSort, string][]).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          variant={showFilters || advancedCount > 0 ? 'secondary' : 'outline'}
          aria-expanded={showFilters}
          onClick={() => setShowFilters((v) => !v)}
        >
          <SlidersHorizontal />
          Filteri
          {advancedCount > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
              {advancedCount}
            </span>
          )}
        </Button>
      </div>

      <div className={cn('grid gap-4 rounded-xl border bg-muted/30 p-4 sm:grid-cols-2 xl:grid-cols-4', !showFilters && 'hidden')}>
        <FormField id="filter-min" label={`Cijena od (${currency})`}>
          <Input
            id="filter-min"
            type="number"
            min={0}
            step="0.01"
            placeholder="0"
            value={filters.minPrice}
            onChange={(e) => setFilters({ minPrice: e.target.value })}
          />
        </FormField>
        <FormField id="filter-max" label={`Cijena do (${currency})`}>
          <Input
            id="filter-max"
            type="number"
            min={0}
            step="0.01"
            placeholder="bez limita"
            value={filters.maxPrice}
            onChange={(e) => setFilters({ maxPrice: e.target.value })}
          />
        </FormField>
        <FormField id="filter-vat" label="PDV stopa">
          <Select value={filters.vat || ANY} onValueChange={(vat) => setFilters({ vat: vat === ANY ? '' : vat })}>
            <SelectTrigger id="filter-vat" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Sve stope</SelectItem>
              {vatOptions.map((rate) => (
                <SelectItem key={rate} value={String(rate)}>
                  {formatNumber(rate)}%
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="filter-unit" label="Jedinica mjere">
          <Select value={filters.unit || ANY} onValueChange={(unit) => setFilters({ unit: unit === ANY ? '' : unit })}>
            <SelectTrigger id="filter-unit" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Sve jedinice</SelectItem>
              {unitOptions.map((unit) => (
                <SelectItem key={unit} value={unit}>
                  {unit}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        {advancedCount > 0 && (
          <div className="sm:col-span-2 xl:col-span-4">
            <Button size="sm" variant="ghost" onClick={clearAdvanced}>
              <X />
              Očisti filtere
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
