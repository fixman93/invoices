import { z } from 'zod';

export const setPasswordSchema = z.object({
  password: z.string().min(8, 'Lozinka mora imati bar 8 karaktera').max(128),
});
