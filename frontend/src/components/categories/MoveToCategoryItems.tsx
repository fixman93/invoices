import { Check, Plus } from 'lucide-react'
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import type { Category } from '@/types/models'
import { UNCATEGORIZED_LABEL } from '@/utils/categories'
import { CategoryDot } from './CategoryBadge'

interface MoveToCategoryItemsProps {
  categories: Category[]
  /** Highlights the current category (single product); undefined for a mixed selection. */
  current?: string | null
  onSelect: (categoryId: string | null) => void
  onCreateNew: () => void
  label?: string
}

/** Dropdown items: every category, "Bez kategorije", and "Nova kategorija…". */
export const MoveToCategoryItems = ({ categories, current, onSelect, onCreateNew, label = 'Premjesti u' }: MoveToCategoryItemsProps) => (
  <>
    <DropdownMenuLabel className="text-xs text-muted-foreground">{label}</DropdownMenuLabel>
    <div className="max-h-64 overflow-y-auto">
      {categories.map((c) => (
        <DropdownMenuItem key={c._id} onSelect={() => onSelect(c._id)}>
          <CategoryDot category={c} />
          <span className="truncate">{c.name}</span>
          {current === c._id && <Check className="ml-auto" />}
        </DropdownMenuItem>
      ))}
      <DropdownMenuItem onSelect={() => onSelect(null)}>
        <CategoryDot category={null} />
        <span className="text-muted-foreground">{UNCATEGORIZED_LABEL}</span>
        {current === null && <Check className="ml-auto" />}
      </DropdownMenuItem>
    </div>
    <DropdownMenuSeparator />
    <DropdownMenuItem onSelect={onCreateNew}>
      <Plus />
      Nova kategorija…
    </DropdownMenuItem>
  </>
)
