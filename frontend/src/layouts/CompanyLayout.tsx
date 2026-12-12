import { Building2, ChevronLeft, Eye } from 'lucide-react'
import { Link, NavLink, Outlet, useParams } from 'react-router-dom'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { useCompany } from '@/hooks/useCompanies'
import { cn } from '@/utils/cn'
import type { CompanyOutletContext } from './company-context'

const TABS = [
  { to: 'invoices', label: 'Fakture' },
  { to: 'products', label: 'Proizvodi' },
  { to: 'clients', label: 'Kupci' },
  { to: 'settings', label: 'Podešavanja' },
]

const CompanyLayout = () => {
  const { companyId = '' } = useParams()
  const { data: company, isLoading, error, refetch } = useCompany(companyId)

  if (isLoading) return <LoadingState />
  if (error || !company) return <ErrorState error={error ?? new Error('Firma nije pronađena')} onRetry={() => void refetch()} />

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        {company.access?.readOnly && company.access.owner ? (
          <Link
            to={`/admin/users/${company.access.owner.id}`}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="size-4" />
            Korisnik {company.access.owner.name}
          </Link>
        ) : (
          <Link to="/companies" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-4" />
            Sve firme
          </Link>
        )}
        {company.access?.readOnly && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            <Eye className="mt-0.5 size-4 shrink-0" />
            <p>
              <span className="font-medium">Admin pregled – samo čitanje.</span> Firma pripada korisniku{' '}
              <span className="font-medium">
                {company.access.owner?.name} ({company.access.owner?.email})
              </span>
              . Možete pregledati sve i preuzimati PDF-ove, ali ne i mijenjati podatke.
            </p>
          </div>
        )}
        <div className="flex items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
            {company.logo ? (
              <img src={company.logo.url} alt="" className="max-h-full max-w-full object-contain p-1" />
            ) : (
              <Building2 className="size-5 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-heading text-2xl font-semibold tracking-tight">{company.name}</h1>
            <p className="text-sm text-muted-foreground">
              PDV {company.vatRate}% · {company.currency}
              {company.taxId && ` · PIB ${company.taxId}`}
            </p>
          </div>
        </div>
      </div>

      <nav className="-mx-4 overflow-x-auto border-b px-4">
        <div className="flex gap-1">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                cn(
                  '-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
                  isActive ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                )
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </div>
      </nav>

      <Outlet context={{ company } satisfies CompanyOutletContext} />
    </div>
  )
}

export default CompanyLayout
