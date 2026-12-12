import type { ApiResponse } from '@/types/api'
import type { Category, CategoryInput } from '@/types/models'
import { api } from './api'

const base = (companyId: string) => `/companies/${companyId}/categories`

export const categoryService = {
  list: async (companyId: string) => (await api.get<ApiResponse<Category[]>>(base(companyId))).data.data,
  create: async (companyId: string, body: CategoryInput) =>
    (await api.post<ApiResponse<Category>>(base(companyId), body)).data.data,
  update: async (companyId: string, id: string, body: Partial<CategoryInput>) =>
    (await api.patch<ApiResponse<Category>>(`${base(companyId)}/${id}`, body)).data.data,
  /** Products of the deleted category move to `moveTo`, or become uncategorised when it is null. */
  remove: async (companyId: string, id: string, moveTo: string | null) =>
    (await api.delete<ApiResponse<{ movedProducts: number }>>(`${base(companyId)}/${id}`, { params: { moveTo: moveTo ?? undefined } }))
      .data.data,
}
