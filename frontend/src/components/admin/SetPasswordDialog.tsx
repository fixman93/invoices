import { Copy, Eye, EyeOff, KeyRound, Loader2, RefreshCw } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { FormField } from '@/components/FormField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useSetUserPassword } from '@/hooks/useAdmin'
import { getApiErrorMessage } from '@/services/api'
import type { AdminUser } from '@/types/models'

const MIN_LENGTH = 8

/** 12 random characters without look-alikes (0/O, 1/l/I). */
const generatePassword = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint32Array(12))
  return Array.from(bytes, (n) => alphabet[n % alphabet.length]).join('')
}

export const SetPasswordDialog = ({ user, isSelf }: { user: AdminUser; isSelf: boolean }) => {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const mutation = useSetUserPassword()

  const onOpenChange = (next: boolean) => {
    if (next) {
      setPassword('')
      setVisible(false)
    }
    setOpen(next)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password)
      toast.success('Lozinka je kopirana')
    } catch {
      toast.error('Kopiranje nije uspjelo')
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (password.length < MIN_LENGTH) {
      toast.error(`Lozinka mora imati bar ${MIN_LENGTH} karaktera`)
      return
    }
    mutation.mutate(
      { userId: user.id, password },
      {
        onSuccess: (res) => {
          toast.success(res.message)
          setOpen(false)
        },
        onError: (error) => toast.error(getApiErrorMessage(error)),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <KeyRound />
          Promijeni lozinku
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>Nova lozinka</DialogTitle>
            <DialogDescription>
              {user.name} · {user.email}
            </DialogDescription>
          </DialogHeader>

          <FormField
            id="admin-new-password"
            label="Nova lozinka"
            hint={
              isSelf
                ? `Najmanje ${MIN_LENGTH} karaktera. Ostajete prijavljeni.`
                : `Najmanje ${MIN_LENGTH} karaktera. Korisnik se odjavljuje sa svih uređaja i prijavljuje novom lozinkom.`
            }
          >
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="admin-new-password"
                  type={visible ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={MIN_LENGTH}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setVisible((v) => !v)}
                  aria-label={visible ? 'Sakrij lozinku' : 'Prikaži lozinku'}
                  className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                title="Generiši lozinku"
                aria-label="Generiši lozinku"
                onClick={() => {
                  setPassword(generatePassword())
                  setVisible(true)
                }}
              >
                <RefreshCw />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                title="Kopiraj"
                aria-label="Kopiraj lozinku"
                disabled={!password}
                onClick={() => void copy()}
              >
                <Copy />
              </Button>
            </div>
          </FormField>

          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" />}
              Sačuvaj lozinku
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
