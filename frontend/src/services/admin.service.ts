import type { ApiResponse } from '@/types/api'
import type { AdminUser } from '@/types/models'
import { api } from './api'

export const adminService = {
  listUsers: async () => (await api.get<ApiResponse<AdminUser[]>>('/admin/users')).data.data,
  setPassword: async (userId: string, password: string) =>
    (await api.patch<ApiResponse<null>>(`/admin/users/${userId}/password`, { password })).data,
}
