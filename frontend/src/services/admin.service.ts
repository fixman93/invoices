import type { ApiResponse } from '@/types/api'
import type { AdminUser, AdminUserDetail } from '@/types/models'
import { api } from './api'

export const adminService = {
  listUsers: async () => (await api.get<ApiResponse<AdminUser[]>>('/admin/users')).data.data,
  getUser: async (userId: string) => (await api.get<ApiResponse<AdminUserDetail>>(`/admin/users/${userId}`)).data.data,
  setPassword: async (userId: string, password: string) =>
    (await api.patch<ApiResponse<null>>(`/admin/users/${userId}/password`, { password })).data,
}
