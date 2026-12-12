import type { Category } from '@/types/models'
import { cn } from '@/utils/cn'
import { CATEGORY_COLOR_CLASSES, UNCATEGORIZED_LABEL } from '@/utils/categories'

export const CategoryDot = ({ category, className }: { category: Category | null | undefined; className?: string }) => (
  <span
    aria-hidden
    className={cn(
      'inline-block size-2.5 shrink-0 rounded-full',
      category ? CATEGORY_COLOR_CLASSES[category.color].dot : 'border border-dashed border-muted-foreground/60',
      className,
    )}
  />
)

/** Coloured pill with the category name; dashed grey "Bez kategorije" when there is none. */
export const CategoryBadge = ({ category, className }: { category: Category | null | undefined; className?: string }) => (
  <span
    className={cn(
      'inline-flex max-w-44 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
      category ? CATEGORY_COLOR_CLASSES[category.color].badge : 'border border-dashed text-muted-foreground',
      className,
    )}
  >
    <CategoryDot category={category} className="size-2" />
    <span className="truncate">{category?.name ?? UNCATEGORIZED_LABEL}</span>
  </span>
)
