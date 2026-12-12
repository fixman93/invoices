import { ChevronDown, FolderInput, Package, Pencil, Plus, SearchX, Tags, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CategoryBadge } from '@/components/categories/CategoryBadge'
import { CategoryDialog } from '@/components/categories/CategoryDialog'
import { MoveToCategoryItems } from '@/components/categories/MoveToCategoryItems'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { CategorySidebar } from '@/components/products/CategorySidebar'
import { ProductDialog } from '@/components/products/ProductDialog'
import { ProductToolbar } from '@/components/products/ProductToolbar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useProductFilters } from '@/hooks/useProductFilters'
import { useCategories, useProductMutations, useProducts } from '@/hooks/useProducts'
import { useCurrentCompany, useReadOnly } from '@/layouts/company-context'
import { getApiErrorMessage } from '@/services/api'
import type { Product } from '@/types/models'
import { categoryMap, UNCATEGORIZED_LABEL } from '@/utils/categories'
import { formatMoney, formatNumber } from '@/utils/format'
import { calculateLine } from '@/utils/invoice'
import { effectiveVatRate, filterProducts } from '@/utils/product-filters'

const productsLabel = (n: number) => (n === 1 ? '1 proizvod' : `${n} proizvoda`)

const ProductsPage = () => {
  const company = useCurrentCompany()
  const readOnly = useReadOnly()
  const { data: products, isLoading, error, refetch } = useProducts(company._id)
  const { data: categories = [] } = useCategories(company._id)
  const { remove, bulkSetCategory, bulkDelete } = useProductMutations(company._id)
  const { filters, setFilters, advancedCount, clearAdvanced, clearAll } = useProductFilters()

  const [selected, setSelected] = useState<Set<string>>(new Set())
  /** Products waiting to be moved into a category that is being created right now. */
  const [moveIntoNew, setMoveIntoNew] = useState<string[] | null>(null)

  const categoriesById = useMemo(() => categoryMap(categories), [categories])
  const activeCategory = categoriesById.get(filters.category) ?? null
  // A category id in the URL that no longer exists (e.g. deleted) falls back to "all".
  const category = filters.category === 'all' || filters.category === 'none' || activeCategory ? filters.category : 'all'

  const allProducts = useMemo(() => products ?? [], [products])
  const visible = useMemo(
    () => filterProducts(allProducts, { ...filters, category }, company.vatRate),
    [allProducts, filters, category, company.vatRate],
  )
  const uncategorizedCount = allProducts.filter((p) => p.category === null).length
  const vatOptions = useMemo(
    () => [...new Set(allProducts.map((p) => effectiveVatRate(p, company.vatRate)))].sort((a, b) => a - b),
    [allProducts, company.vatRate],
  )
  const unitOptions = useMemo(() => [...new Set(allProducts.map((p) => p.unit).filter(Boolean))].sort(), [allProducts])

  // Only rows that are currently visible count as selected – filters never act on hidden products.
  const selectedVisible = visible.filter((p) => selected.has(p._id))
  const allVisibleSelected = visible.length > 0 && selectedVisible.length === visible.length
  const toggleAll = () => setSelected(allVisibleSelected ? new Set() : new Set(visible.map((p) => p._id)))
  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const moveProducts = (ids: string[], categoryId: string | null) =>
    bulkSetCategory.mutate(
      { ids, category: categoryId },
      {
        onSuccess: () => {
          const target = categoryId ? `u „${categoriesById.get(categoryId)?.name ?? 'kategoriju'}"` : `u „${UNCATEGORIZED_LABEL}"`
          toast.success(`${productsLabel(ids.length)} premješteno ${target}`)
          setSelected(new Set())
        },
        onError: (err) => toast.error(getApiErrorMessage(err)),
      },
    )

  const deleteSelected = () =>
    bulkDelete.mutate(
      selectedVisible.map((p) => p._id),
      {
        onSuccess: ({ deleted }) => {
          toast.success(`Obrisano: ${productsLabel(deleted)}`)
          setSelected(new Set())
        },
        onError: (err) => toast.error(getApiErrorMessage(err)),
      },
    )

  const addButton = (
    <ProductDialog
      company={company}
      defaultCategory={activeCategory?._id ?? null}
      trigger={
        <Button>
          <Plus />
          Novi proizvod
        </Button>
      }
    />
  )

  const hasFilters = Boolean(filters.q) || advancedCount > 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proizvodi i usluge"
        description="Cijene su bez PDV-a."
        actions={
          readOnly ? undefined : (
          <>
            <CategoryDialog
              companyId={company._id}
              onSaved={(c) => setFilters({ category: c._id })}
              trigger={
                <Button variant="outline">
                  <Tags />
                  Nova kategorija
                </Button>
              }
            />
            {addButton}
          </>
          )
        }
      />

      {isLoading && <LoadingState />}
      {error && <ErrorState error={error} onRetry={() => void refetch()} />}
      {products?.length === 0 && (
        <EmptyState icon={Package} title="Nema proizvoda" description="Dodajte proizvode ili usluge koje prodajete." action={readOnly ? undefined : addButton} />
      )}

      {products && products.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <CategorySidebar
            companyId={company._id}
            readOnly={readOnly}
            categories={categories}
            total={allProducts.length}
            uncategorized={uncategorizedCount}
            active={category}
            onSelect={(value) => {
              setFilters({ category: value })
              setSelected(new Set())
            }}
          />

          <div className="min-w-0 space-y-4">
            {uncategorizedCount > 0 && category !== 'none' && !readOnly && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/40 px-4 py-3 text-sm">
                <p>
                  <span className="font-medium">{productsLabel(uncategorizedCount)}</span>{' '}
                  <span className="text-muted-foreground">
                    nema kategoriju. Označite ih i premjestite u kategoriju.
                  </span>
                </p>
                <Button size="sm" variant="outline" onClick={() => setFilters({ category: 'none' })}>
                  <FolderInput />
                  Prikaži bez kategorije
                </Button>
              </div>
            )}

            <ProductToolbar
              companyId={company._id}
              readOnly={readOnly}
              currency={company.currency}
              filters={filters}
              setFilters={setFilters}
              advancedCount={advancedCount}
              clearAdvanced={clearAdvanced}
              vatOptions={vatOptions}
              unitOptions={unitOptions}
              activeCategory={activeCategory}
              categories={categories}
              onCategoryDeleted={() => setFilters({ category: 'all' })}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                {visible.length === allProducts.length
                  ? productsLabel(allProducts.length)
                  : `Prikazano ${visible.length} od ${allProducts.length}`}
              </span>
              {hasFilters && (
                <button type="button" onClick={clearAll} className="font-medium text-foreground underline-offset-4 hover:underline">
                  Očisti pretragu i filtere
                </button>
              )}
            </div>

            {visible.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title="Nema rezultata"
                description={
                  hasFilters
                    ? 'Nijedan proizvod ne odgovara pretrazi i filterima.'
                    : category === 'none'
                      ? 'Svi proizvodi imaju kategoriju.'
                      : 'Ova kategorija je prazna. Dodajte novi proizvod ili premjestite postojeće.'
                }
                action={
                  hasFilters ? (
                    <Button variant="outline" onClick={clearAll}>
                      Očisti filtere
                    </Button>
                  ) : category !== 'none' && !readOnly ? (
                    addButton
                  ) : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border">
                <Table className="min-w-[760px]">
                  <TableHeader>
                    <TableRow>
                      {!readOnly && (
                      <TableHead className="w-10">
                        <Checkbox
                          aria-label="Označi sve prikazane"
                          checked={allVisibleSelected ? true : selectedVisible.length > 0 ? 'indeterminate' : false}
                          onCheckedChange={toggleAll}
                        />
                      </TableHead>
                      )}
                      <TableHead>Naziv</TableHead>
                      <TableHead>Kategorija</TableHead>
                      <TableHead>Jed.</TableHead>
                      <TableHead className="text-right">Cijena bez PDV</TableHead>
                      <TableHead className="text-right">PDV</TableHead>
                      <TableHead className="text-right">Cijena sa PDV</TableHead>
                      {!readOnly && <TableHead className="w-20" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((product) => (
                      <ProductRow
                        key={product._id}
                        product={product}
                        readOnly={readOnly}
                        selected={selected.has(product._id)}
                        onToggle={() => toggleOne(product._id)}
                        onMove={(categoryId) => moveProducts([product._id], categoryId)}
                        onMoveToNew={() => setMoveIntoNew([product._id])}
                        onDelete={() =>
                          remove.mutate(product._id, {
                            onSuccess: () => toast.success('Proizvod je obrisan'),
                            onError: (err) => toast.error(getApiErrorMessage(err)),
                          })
                        }
                      />
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating bar for the selected products */}
      {selectedVisible.length > 0 && !readOnly && (
        <div className="sticky bottom-4 z-20 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-xl border bg-popover px-3 py-2 shadow-lg">
          <span className="px-1 text-sm font-medium">{selectedVisible.length} izabrano</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" disabled={bulkSetCategory.isPending}>
                <FolderInput />
                Premjesti u kategoriju
                <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" side="top" className="w-56">
              <MoveToCategoryItems
                categories={categories}
                onSelect={(categoryId) => moveProducts(selectedVisible.map((p) => p._id), categoryId)}
                onCreateNew={() => setMoveIntoNew(selectedVisible.map((p) => p._id))}
              />
            </DropdownMenuContent>
          </DropdownMenu>
          <ConfirmDialog
            trigger={
              <Button size="sm" variant="outline" disabled={bulkDelete.isPending}>
                <Trash2 />
                Obriši
              </Button>
            }
            title={`Obrisati ${productsLabel(selectedVisible.length)}?`}
            description="Obrisani proizvodi neće biti dostupni za nove fakture. Postojeće fakture ostaju iste."
            onConfirm={deleteSelected}
          />
          <Button size="icon-sm" variant="ghost" aria-label="Poništi izbor" onClick={() => setSelected(new Set())}>
            <X />
          </Button>
        </div>
      )}

      {/* "Nova kategorija…" from a move menu: create it, then move the products into it. */}
      <CategoryDialog
        companyId={company._id}
        open={moveIntoNew !== null}
        onOpenChange={(open) => !open && setMoveIntoNew(null)}
        onSaved={(c) => {
          if (moveIntoNew) moveProducts(moveIntoNew, c._id)
          setMoveIntoNew(null)
        }}
      />
    </div>
  )
}

interface ProductRowProps {
  product: Product
  readOnly: boolean
  selected: boolean
  onToggle: () => void
  onMove: (categoryId: string | null) => void
  onMoveToNew: () => void
  onDelete: () => void
}

const ProductRow = ({ product, readOnly, selected, onToggle, onMove, onMoveToNew, onDelete }: ProductRowProps) => {
  const company = useCurrentCompany()
  const { data: categories = [] } = useCategories(company._id)
  const category = categories.find((c) => c._id === product.category) ?? null
  const vatRate = effectiveVatRate(product, company.vatRate)
  const { totalAmount } = calculateLine(1, product.price, vatRate)

  return (
    <TableRow data-state={selected ? 'selected' : undefined}>
      {!readOnly && (
        <TableCell>
          <Checkbox aria-label={`Označi ${product.name}`} checked={selected} onCheckedChange={onToggle} />
        </TableCell>
      )}
      <TableCell className="max-w-72">
        <p className="truncate font-medium">{product.name}</p>
        {(product.code || product.description) && (
          <p className="truncate text-xs text-muted-foreground">
            {product.code && <span className="font-mono">{product.code}</span>}
            {product.code && product.description && ' · '}
            {product.description}
          </p>
        )}
      </TableCell>
      <TableCell>
        {readOnly ? (
          <CategoryBadge category={category} />
        ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="group inline-flex items-center gap-0.5 rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              aria-label={`Kategorija: ${category?.name ?? UNCATEGORIZED_LABEL}. Promijeni`}
            >
              <CategoryBadge category={category} />
              <ChevronDown className="size-3.5 text-muted-foreground opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <MoveToCategoryItems categories={categories} current={product.category} onSelect={onMove} onCreateNew={onMoveToNew} />
          </DropdownMenuContent>
        </DropdownMenu>
        )}
      </TableCell>
      <TableCell>{product.unit}</TableCell>
      <TableCell className="text-right tabular-nums">{formatMoney(product.price, company.currency)}</TableCell>
      <TableCell className="text-right tabular-nums">
        {formatNumber(vatRate)}%{product.vatRate === null && <span className="text-muted-foreground"> (firma)</span>}
      </TableCell>
      <TableCell className="text-right tabular-nums">{formatMoney(totalAmount, company.currency)}</TableCell>
      {!readOnly && (
      <TableCell>
        <div className="flex justify-end gap-1">
          <ProductDialog
            company={company}
            product={product}
            trigger={
              <Button size="icon-sm" variant="ghost" aria-label={`Izmijeni ${product.name}`}>
                <Pencil />
              </Button>
            }
          />
          <ConfirmDialog
            trigger={
              <Button size="icon-sm" variant="ghost" aria-label={`Obriši ${product.name}`}>
                <Trash2 />
              </Button>
            }
            title="Obrisati proizvod?"
            description={`"${product.name}" neće biti dostupan za nove fakture. Postojeće fakture ostaju iste.`}
            onConfirm={onDelete}
          />
        </div>
      </TableCell>
      )}
    </TableRow>
  )
}

export default ProductsPage
