import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useCategoryMutations } from '@/hooks/useProducts'
import { getApiErrorMessage } from '@/services/api'
import type { Category } from '@/types/models'
import { UNCATEGORIZED_LABEL } from '@/utils/categories'
import { CategoryDot } from './CategoryBadge'

const NONE = '__none__'

interface DeleteCategoryDialogProps {
  companyId: string
  category: Category
  categories: Category[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

/** Deleting a category never deletes products – the user chooses where they go. */
export const DeleteCategoryDialog = ({ companyId, category, categories, open, onOpenChange, onDeleted }: DeleteCategoryDialogProps) => {
  const [moveTo, setMoveTo] = useState(NONE)
  const { remove } = useCategoryMutations(companyId)
  const others = categories.filter((c) => c._id !== category._id)

  const confirm = () =>
    remove.mutate(
      { id: category._id, moveTo: moveTo === NONE ? null : moveTo },
      {
        onSuccess: () => {
          toast.success(`Kategorija "${category.name}" je obrisana`)
          onOpenChange(false)
          onDeleted?.()
        },
        onError: (error) => toast.error(getApiErrorMessage(error)),
      },
    )

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setMoveTo(NONE)
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Obrisati kategoriju „{category.name}"?</DialogTitle>
          <DialogDescription>
            {category.productCount === 0
              ? 'Kategorija je prazna.'
              : `Proizvodi se ne brišu. ${category.productCount === 1 ? 'Jedan proizvod' : `${category.productCount} proizvoda`} iz ove kategorije premjestiće se tamo gdje izaberete.`}
          </DialogDescription>
        </DialogHeader>

        {category.productCount > 0 && (
          <div className="grid gap-2">
            <Label htmlFor="move-to">Premjesti proizvode u</Label>
            <Select value={moveTo} onValueChange={setMoveTo}>
              <SelectTrigger id="move-to" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>
                  <CategoryDot category={null} />
                  {UNCATEGORIZED_LABEL}
                </SelectItem>
                {others.map((c) => (
                  <SelectItem key={c._id} value={c._id}>
                    <CategoryDot category={c} />
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Odustani
          </Button>
          <Button variant="destructive" disabled={remove.isPending} onClick={confirm}>
            {remove.isPending && <Loader2 className="animate-spin" />}
            Obriši kategoriju
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
