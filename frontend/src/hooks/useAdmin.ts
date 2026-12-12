import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'

const usersKey = ['admin', 'users'] as const

export const useAdminUsers = () => useQuery({ queryKey: usersKey, queryFn: adminService.listUsers })

export const useAdminUser = (userId: string) =>
  useQuery({ queryKey: [...usersKey, userId], queryFn: () => adminService.getUser(userId), enabled: Boolean(userId) })

export const useSetUserPassword = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, password }: { userId: string; password: string }) => adminService.setPassword(userId, password),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: usersKey }),
  })
}
