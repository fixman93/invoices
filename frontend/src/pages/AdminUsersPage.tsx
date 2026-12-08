import { Users } from 'lucide-react'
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
  const { data: users, isLoading, error, refetch } = useAdminUsers()

  return (
    <div className="space-y-6">
      <PageHeader title="Korisnici" description="Svi nalozi u aplikaciji. Ovdje možete postaviti novu lozinku bilo kom korisniku." />

      {isLoading && <LoadingState />}
      {error && <ErrorState error={error} onRetry={() => void refetch()} />}
      {users && users.length === 0 && <EmptyState icon={Users} title="Nema korisnika" />}

      {users && users.length > 0 && (
        <div className="overflow-x-auto rounded-xl border">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead>Ime</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-right">Firme</TableHead>
                <TableHead>Registrovan</TableHead>
                <TableHead>Lozinka mijenjana</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      {user.name}
                      {user.isAdmin && <Badge variant="secondary">Admin</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-64 truncate">{user.email}</TableCell>
                  <TableCell className="text-right tabular-nums">{user.companies}</TableCell>
                  <TableCell>{formatDate(user.createdAt)}</TableCell>
                  <TableCell className="text-muted-foreground">{user.passwordChangedAt ? formatDate(user.passwordChangedAt) : '—'}</TableCell>
                  <TableCell className="text-right">
                    <SetPasswordDialog user={user} isSelf={user.id === me?.id} />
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
