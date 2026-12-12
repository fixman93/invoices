import { Building2, ChevronLeft, ChevronRight, FileText, Package, Tags, Users } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { SetPasswordDialog } from '@/components/admin/SetPasswordDialog'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { useAdminUser } from '@/hooks/useAdmin'
import { useAuth } from '@/store/auth-context'
import type { AdminCompanySummary } from '@/types/models'
import { formatDate, formatMoney } from '@/utils/format'

const Stat = ({ icon: Icon, label, value }: { icon: typeof FileText; label: string; value: number }) => (
  <div className="flex items-center gap-1.5 text-sm">
    <Icon className="size-3.5 text-muted-foreground" />
    <span className="font-medium tabular-nums">{value}</span>
    <span className="text-muted-foreground">{label}</span>
  </div>
)

const CompanyCard = ({ company }: { company: AdminCompanySummary }) => (
  <Link
    to={`/companies/${company._id}/invoices`}
    className="group flex flex-col gap-4 rounded-xl border p-4 transition hover:border-foreground/30 hover:shadow-sm"
  >
    <div className="flex items-center gap-3">
      <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
        {company.logo ? (
          <img src={company.logo.url} alt="" className="max-h-full max-w-full object-contain p-1" />
        ) : (
          <Building2 className="size-5 text-muted-foreground" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{company.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {[company.city, company.taxId && `PIB ${company.taxId}`, company.currency].filter(Boolean).join(' · ')}
        </p>
      </div>
      <ChevronRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5" />
    </div>

    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
      <Stat icon={FileText} label="faktura" value={company.counts.invoices} />
      <Stat icon={Package} label="proizvoda" value={company.counts.products} />
      <Stat icon={Users} label="kupaca" value={company.counts.clients} />
      <Stat icon={Tags} label="kategorija" value={company.counts.categories} />
    </div>

    <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-3 text-sm">
      <div>
        <p className="text-xs text-muted-foreground">Fakturisano</p>
        <p className="font-semibold tabular-nums">{formatMoney(company.invoicedTotal, company.currency)}</p>
      </div>
      <div>
        <p className="text-xs text-muted-foreground">Neplaćeno</p>
        <p className="font-semibold tabular-nums">{formatMoney(company.unpaidTotal, company.currency)}</p>
      </div>
      <p className="col-span-2 text-xs text-muted-foreground">
        Zadnja faktura: {company.lastInvoiceDate ? formatDate(company.lastInvoiceDate) : '—'}
      </p>
    </div>
  </Link>
)

const AdminUserDetailPage = () => {
  const { userId = '' } = useParams()
  const { user: me } = useAuth()
  const { data, isLoading, error, refetch } = useAdminUser(userId)

  if (isLoading) return <LoadingState />
  if (error || !data) return <ErrorState error={error ?? new Error('Korisnik nije pronađen')} onRetry={() => void refetch()} />

  const { user, companies } = data

  return (
    <div className="space-y-6">
      <Link to="/admin/users" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" />
        Svi korisnici
      </Link>

      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {user.name}
            {user.isAdmin && <Badge variant="secondary">Admin</Badge>}
          </span>
        }
        description={`${user.email} · registrovan ${formatDate(user.createdAt)}`}
        actions={<SetPasswordDialog user={{ ...user, companies: companies.length, invoices: 0 }} isSelf={user.id === me?.id} />}
      />

      <div>
        <h2 className="mb-3 text-sm font-semibold">
          Firme <span className="font-normal text-muted-foreground">({companies.length})</span>
        </h2>
        {companies.length === 0 ? (
          <EmptyState icon={Building2} title="Korisnik nema firmi" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {companies.map((company) => (
              <CompanyCard key={company._id} company={company} />
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Klikom na firmu otvarate njene fakture, proizvode, kupce i podešavanja – samo za pregled.
        </p>
      </div>
    </div>
  )
}

export default AdminUserDetailPage
