import type { Category, CategoryColor } from '@/types/models'

/** Tailwind classes per category colour (literal strings so Tailwind keeps them). */
export const CATEGORY_COLOR_CLASSES: Record<CategoryColor, { dot: string; badge: string; label: string }> = {
  slate: { dot: 'bg-slate-500', badge: 'bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300', label: 'Siva' },
  red: { dot: 'bg-red-500', badge: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300', label: 'Crvena' },
  orange: { dot: 'bg-orange-500', badge: 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300', label: 'Narandžasta' },
  amber: { dot: 'bg-amber-500', badge: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300', label: 'Žuta' },
  green: { dot: 'bg-green-500', badge: 'bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-300', label: 'Zelena' },
  teal: { dot: 'bg-teal-500', badge: 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300', label: 'Tirkizna' },
  blue: { dot: 'bg-blue-500', badge: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300', label: 'Plava' },
  indigo: { dot: 'bg-indigo-500', badge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300', label: 'Indigo' },
  violet: { dot: 'bg-violet-500', badge: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300', label: 'Ljubičasta' },
  pink: { dot: 'bg-pink-500', badge: 'bg-pink-50 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300', label: 'Roze' },
}

export const UNCATEGORIZED_LABEL = 'Bez kategorije'

export const categoryMap = (categories: Category[] | undefined) => new Map((categories ?? []).map((c) => [c._id, c]))
