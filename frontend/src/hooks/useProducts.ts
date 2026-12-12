import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { categoryService } from '@/services/category.service'
import { productService } from '@/services/product.service'
import type { CategoryInput, ProductInput } from '@/types/models'

const productsKey = (companyId: string) => ['companies', companyId, 'products'] as const
const categoriesKey = (companyId: string) => ['companies', companyId, 'categories'] as const

export const useProducts = (companyId: string) =>
  useQuery({ queryKey: productsKey(companyId), queryFn: () => productService.list(companyId) })

export const useCategories = (companyId: string) =>
  useQuery({ queryKey: categoriesKey(companyId), queryFn: () => categoryService.list(companyId) })

/** Products and categories depend on each other (category product counts), so changes refresh both. */
const useInvalidateCatalog = (companyId: string) => {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: productsKey(companyId) }),
      queryClient.invalidateQueries({ queryKey: categoriesKey(companyId) }),
    ])
}

export const useProductMutations = (companyId: string) => {
  const onSuccess = useInvalidateCatalog(companyId)
  return {
    create: useMutation({ mutationFn: (body: ProductInput) => productService.create(companyId, body), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: Partial<ProductInput> }) => productService.update(companyId, id, body),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: string) => productService.remove(companyId, id), onSuccess }),
    bulkSetCategory: useMutation({
      mutationFn: ({ ids, category }: { ids: string[]; category: string | null }) =>
        productService.bulkSetCategory(companyId, ids, category),
      onSuccess,
    }),
    bulkDelete: useMutation({ mutationFn: (ids: string[]) => productService.bulkDelete(companyId, ids), onSuccess }),
  }
}

export const useCategoryMutations = (companyId: string) => {
  const onSuccess = useInvalidateCatalog(companyId)
  return {
    create: useMutation({ mutationFn: (body: CategoryInput) => categoryService.create(companyId, body), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: Partial<CategoryInput> }) => categoryService.update(companyId, id, body),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: ({ id, moveTo }: { id: string; moveTo: string | null }) => categoryService.remove(companyId, id, moveTo),
      onSuccess,
    }),
  }
}
