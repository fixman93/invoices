import { z } from 'zod';
import { CATEGORY_COLORS } from '../models/Category.js';

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Naziv kategorije je obavezan').max(60, 'Naziv može imati najviše 60 karaktera'),
  color: z.enum(CATEGORY_COLORS).optional(),
});

export const categoryUpdateSchema = categorySchema.partial();

