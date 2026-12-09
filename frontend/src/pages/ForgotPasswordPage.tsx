import { Loader2, MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { FormField } from '@/components/FormField'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getApiErrorMessage } from '@/services/api'
import { authService } from '@/services/auth.service'

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await authService.forgotPassword(email)
      setSentTo(email)
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const backToLogin = (
    <Link to="/login" className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
      Nazad na prijavu
    </Link>
  )

  if (sentTo) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-muted">
            <MailCheck className="size-5" />
          </div>
          <CardTitle className="text-xl">Provjerite email</CardTitle>
          <CardDescription>
            Ako nalog sa adresom <span className="font-medium text-foreground">{sentTo}</span> postoji, poslali smo link za
            promjenu lozinke. Link važi 1 sat. Ako ga ne vidite, provjerite i spam folder.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex-col gap-3">
          <Button variant="outline" className="w-full" onClick={() => setSentTo(null)}>
            Pošalji ponovo
          </Button>
          {backToLogin}
        </CardFooter>
      </Card>
    )
  }

  return (
    <Card>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <CardHeader>
          <CardTitle className="text-xl">Zaboravljena lozinka</CardTitle>
          <CardDescription>Unesite email vašeg naloga i poslaćemo vam link za postavljanje nove lozinke.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 py-6">
          <FormField id="email" label="Email">
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
        </CardContent>
        <CardFooter className="flex-col gap-3">
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="animate-spin" />}
            Pošalji link
          </Button>
          {backToLogin}
        </CardFooter>
      </form>
    </Card>
  )
}

export default ForgotPasswordPage
