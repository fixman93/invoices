import { z } from 'zod';
import { objectId, optionalText } from './common.js';

export const productSchema = z.object({
  name: z.string().trim().min(1, 'Naziv je obavezan').max(200),
  description: optionalText(1000),
  code: optionalText(50),
  unit: z.string().trim().min(1).max(20).optional().default('kom'),
  price: z.coerce.number().min(0, 'Cijena ne može biti negativna'),
  vatRate: z.coerce.number().min(0).max(100).nullable().optional().default(null),
  /** `null` = no category. */
  category: objectId.nullable().optional().default(null),
});

// Without the defaults, so a partial update never resets fields it didn't send.
export const productUpdateSchema = z.object({
  name: productSchema.shape.name,
  description: z.string().trim().max(1000),
  code: z.string().trim().max(50),
  unit: z.string().trim().min(1).max(20),
  price: productSchema.shape.price,
  vatRate: z.coerce.number().min(0).max(100).nullable(),
  category: objectId.nullable(),
}).partial();

const productIds = z.array(objectId).min(1, 'Izaberite bar jedan proizvod').max(1000);

export const bulkCategorySchema = z.object({
  productIds,
  /** `null` = remove from category. */
  category: objectId.nullable(),
});

export const bulkDeleteSchema = z.object({ productIds });
