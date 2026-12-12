import { Check, Loader2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { FormField } from '@/components/FormField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCategoryMutations } from '@/hooks/useProducts'
import { getApiErrorMessage } from '@/services/api'
import { CATEGORY_COLORS, type Category, type CategoryColor } from '@/types/models'
import { cn } from '@/utils/cn'
import { CATEGORY_COLOR_CLASSES } from '@/utils/categories'

interface CategoryDialogProps {
  companyId: string
  /** Edit this category; omit to create a new one. */
  category?: Category
  trigger?: ReactNode
  /** Controlled mode (e.g. opened from a menu). */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSaved?: (category: Category) => void
}

export const CategoryDialog = ({ companyId, category, trigger, open: openProp, onOpenChange, onSaved }: CategoryDialogProps) => {
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const [name, setName] = useState(category?.name ?? '')
  /** null = let the server pick the next unused colour. */
  const [color, setColor] = useState<CategoryColor | null>(category?.color ?? null)
  const { create, update } = useCategoryMutations(companyId)
  const mutation = category ? update : create

  const setOpen = (next: boolean) => {
    if (next) {
      setName(category?.name ?? '')
      setColor(category?.color ?? null)
    }
    if (openProp === undefined) setOpenState(next)
    onOpenChange?.(next)
  }

  // Reset the form also when opened from outside (controlled mode).
  const [lastOpen, setLastOpen] = useState(open)
  if (open !== lastOpen) {
    setLastOpen(open)
    if (open) {
      setName(category?.name ?? '')
      setColor(category?.color ?? null)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const body = { name: name.trim(), ...(color && { color }) }
    const options = {
      onSuccess: (saved: Category) => {
        toast.success(category ? 'Kategorija je sačuvana' : `Kategorija "${saved.name}" je dodata`)
        setOpen(false)
        onSaved?.(saved)
      },
      onError: (error: unknown) => toast.error(getApiErrorMessage(error)),
    }
    if (category) update.mutate({ id: category._id, body }, options)
    else create.mutate(body, options)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{category ? 'Izmijeni kategoriju' : 'Nova kategorija'}</DialogTitle>
            <DialogDescription>Kategorije pomažu da brže pronađete proizvode i usluge.</DialogDescription>
          </DialogHeader>

          <FormField id="category-name" label="Naziv *">
            <Input
              id="category-name"
              autoFocus
              required
              maxLength={60}
              placeholder="npr. Usluge, Hardver, Održavanje"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>

          <div className="grid gap-2">
            <Label>Boja</Label>
            <div role="radiogroup" aria-label="Boja kategorije" className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map((c) => {
                const active = color === c
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={CATEGORY_COLOR_CLASSES[c].label}
                    title={CATEGORY_COLOR_CLASSES[c].label}
                    onClick={() => setColor(c)}
                    className={cn(
                      'flex size-7 items-center justify-center rounded-full transition',
                      CATEGORY_COLOR_CLASSES[c].dot,
                      active ? 'ring-2 ring-foreground ring-offset-2 ring-offset-background' : 'hover:scale-110',
                    )}
                  >
                    {active && <Check className="size-4 text-white" />}
                  </button>
                )
              })}
            </div>
            {!category && !color && <p className="text-xs text-muted-foreground">Ako ne izaberete, dodijeliće se boja koja još nije korišćena.</p>}
          </div>

          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending || !name.trim()}>
              {mutation.isPending && <Loader2 className="animate-spin" />}
              {category ? 'Sačuvaj' : 'Dodaj kategoriju'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
