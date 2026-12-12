import type { ApiResponse } from '@/types/api'
import type { Product, ProductInput } from '@/types/models'
import { api } from './api'

const base = (companyId: string) => `/companies/${companyId}/products`

export const productService = {
  list: async (companyId: string) => (await api.get<ApiResponse<Product[]>>(base(companyId))).data.data,
  create: async (companyId: string, body: ProductInput) =>
    (await api.post<ApiResponse<Product>>(base(companyId), body)).data.data,
  update: async (companyId: string, id: string, body: Partial<ProductInput>) =>
    (await api.patch<ApiResponse<Product>>(`${base(companyId)}/${id}`, body)).data.data,
  remove: async (companyId: string, id: string) => {
    await api.delete(`${base(companyId)}/${id}`)
  },
  /** Moves products into a category (`null` = remove from category). */
  bulkSetCategory: async (companyId: string, productIds: string[], category: string | null) =>
    (await api.post<ApiResponse<{ matched: number; modified: number }>>(`${base(companyId)}/bulk-category`, { productIds, category }))
      .data.data,
  bulkDelete: async (companyId: string, productIds: string[]) =>
    (await api.post<ApiResponse<{ deleted: number }>>(`${base(companyId)}/bulk-delete`, { productIds })).data.data,
}
