import { Eye, Users } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { SetPasswordDialog } from '@/components/admin/SetPasswordDialog'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAdminUsers } from '@/hooks/useAdmin'
import { useAuth } from '@/store/auth-context'
import { formatDate } from '@/utils/format'

const AdminUsersPage = () => {
  const { user: me } = useAuth()
  const navigate = useNavigate()
  const { data: users, isLoading, error, refetch } = useAdminUsers()

  return (
    <div className="space-y-6">
      <PageHeader title="Korisnici" description="Svi nalozi u aplikaciji. Otvorite korisnika da pregledate njegove firme, fakture i proizvode, ili mu postavite novu lozinku." />

      {isLoading && <LoadingState />}
      {error && <ErrorState error={error} onRetry={() => void refetch()} />}
      {users && users.length === 0 && <EmptyState icon={Users} title="Nema korisnika" />}

      {users && users.length > 0 && (
        <div className="overflow-x-auto rounded-xl border">
          <Table className="min-w-[820px]">
            <TableHeader>
              <TableRow>
                <TableHead>Ime</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-right">Firme</TableHead>
                <TableHead className="text-right">Fakture</TableHead>
                <TableHead>Registrovan</TableHead>
                <TableHead>Lozinka mijenjana</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id} className="cursor-pointer" onClick={() => navigate(user.id)}>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      <Link to={user.id} onClick={(e) => e.stopPropagation()} className="hover:underline">
                        {user.name}
                      </Link>
                      {user.isAdmin && <Badge variant="secondary">Admin</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-64 truncate">{user.email}</TableCell>
                  <TableCell className="text-right tabular-nums">{user.companies}</TableCell>
                  <TableCell className="text-right tabular-nums">{user.invoices}</TableCell>
                  <TableCell>{formatDate(user.createdAt)}</TableCell>
                  <TableCell className="text-muted-foreground">{user.passwordChangedAt ? formatDate(user.passwordChangedAt) : '—'}</TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link to={user.id}>
                          <Eye />
                          Pregledaj
                        </Link>
                      </Button>
                      <SetPasswordDialog user={user} isSelf={user.id === me?.id} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

export default AdminUsersPage
