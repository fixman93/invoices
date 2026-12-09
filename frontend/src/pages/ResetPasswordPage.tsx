import { Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { FormField } from '@/components/FormField'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getApiErrorMessage } from '@/services/api'
import { useAuth } from '@/store/auth-context'

const MIN_LENGTH = 8

const ResetPasswordPage = () => {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const { resetPassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < MIN_LENGTH) {
      toast.error(`Lozinka mora imati bar ${MIN_LENGTH} karaktera`)
      return
    }
    if (password !== confirm) {
      toast.error('Lozinke se ne poklapaju')
      return
    }
    setSubmitting(true)
    try {
      await resetPassword(token, password)
      toast.success('Lozinka je promijenjena')
      navigate('/companies', { replace: true })
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      setSubmitting(false)
    }
  }

  if (!token) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Neispravan link</CardTitle>
          <CardDescription>Link za promjenu lozinke nije potpun. Zatražite novi link.</CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild className="w-full">
            <Link to="/forgot-password">Zatraži novi link</Link>
          </Button>
        </CardFooter>
      </Card>
    )
  }

  return (
    <Card>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <CardHeader>
          <CardTitle className="text-xl">Nova lozinka</CardTitle>
          <CardDescription>Unesite novu lozinku za vaš nalog.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 py-6">
          <FormField id="password" label="Nova lozinka" hint={`Najmanje ${MIN_LENGTH} karaktera.`}>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              minLength={MIN_LENGTH}
              maxLength={128}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>
          <FormField id="confirm" label="Ponovite lozinku">
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </FormField>
        </CardContent>
        <CardFooter className="flex-col gap-3">
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="animate-spin" />}
            Sačuvaj lozinku
          </Button>
          <Link to="/forgot-password" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Link je istekao? Zatražite novi
          </Link>
        </CardFooter>
      </form>
    </Card>
  )
}

export default ResetPasswordPage
