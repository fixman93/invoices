import { Layers, Plus } from 'lucide-react'
import { CategoryDot } from '@/components/categories/CategoryBadge'
import { CategoryDialog } from '@/components/categories/CategoryDialog'
import { Button } from '@/components/ui/button'
import type { Category } from '@/types/models'
import { cn } from '@/utils/cn'
import { UNCATEGORIZED_LABEL } from '@/utils/categories'

interface CategorySidebarProps {
  companyId: string
  /** Admin view – no creating categories. */
  readOnly?: boolean
  categories: Category[]
  total: number
  uncategorized: number
  /** 'all' | 'none' | category id */
  active: string
  onSelect: (value: string) => void
}

interface Item {
  value: string
  label: string
  count: number
  icon: React.ReactNode
}

/** Category navigation: a vertical list on desktop, scrollable chips on phones. */
export const CategorySidebar = ({ companyId, readOnly = false, categories, total, uncategorized, active, onSelect }: CategorySidebarProps) => {
  const items: Item[] = [
    { value: 'all', label: 'Svi proizvodi', count: total, icon: <Layers className="size-3.5 text-muted-foreground" /> },
    ...categories.map((c) => ({ value: c._id, label: c.name, count: c.productCount, icon: <CategoryDot category={c} /> })),
    ...(uncategorized > 0 || active === 'none'
      ? [{ value: 'none', label: UNCATEGORIZED_LABEL, count: uncategorized, icon: <CategoryDot category={null} /> }]
      : []),
  ]

  const newCategory = (compact: boolean) => (
    <CategoryDialog
      companyId={companyId}
      onSaved={(c) => onSelect(c._id)}
      trigger={
        compact ? (
          <Button size="sm" variant="outline" className="shrink-0 rounded-full">
            <Plus />
            Kategorija
          </Button>
        ) : (
          <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground">
            <Plus />
            Nova kategorija
          </Button>
        )
      }
    />
  )

  return (
    <>
      {/* Phones / tablets */}
      <nav aria-label="Kategorije" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => onSelect(item.value)}
            aria-current={active === item.value ? 'page' : undefined}
            className={cn(
              'flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition',
              active === item.value ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted',
            )}
          >
            {item.value !== 'all' && item.icon}
            <span className="max-w-40 truncate">{item.label}</span>
            <span className={cn('tabular-nums', active === item.value ? 'opacity-70' : 'text-muted-foreground')}>{item.count}</span>
          </button>
        ))}
        {!readOnly && newCategory(true)}
      </nav>

      {/* Desktop */}
      <nav aria-label="Kategorije" className="hidden lg:block">
        <div className="sticky top-20 space-y-1 rounded-xl border p-2">
          <p className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Kategorije</p>
          {items.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => onSelect(item.value)}
              aria-current={active === item.value ? 'page' : undefined}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition',
                active === item.value ? 'bg-muted font-medium' : 'text-foreground/80 hover:bg-muted/60',
              )}
            >
              <span className="flex size-4 items-center justify-center">{item.icon}</span>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{item.count}</span>
            </button>
          ))}
          {categories.length === 0 && !readOnly && (
            <p className="px-2 py-2 text-xs text-muted-foreground">Još nema kategorija. Napravite prvu da grupišete proizvode.</p>
          )}
          {!readOnly && <div className="border-t pt-1">{newCategory(false)}</div>}
        </div>
      </nav>
    </>
  )
}
