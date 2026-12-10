import { z } from 'zod';

const optionalContact = (value: z.ZodType<string>) =>
  z.string().trim().optional().transform(v => v || null).pipe(value.nullable());

export const adminCustomerSchema = z.object({
  first: z.string().trim().min(1).max(60),
  last: z.string().trim().min(1).max(60),
  email: optionalContact(z.string().toLowerCase().email().max(120)),
  phone: optionalContact(z.string().min(6).max(30)),
  level: z.string().trim().max(40).optional().transform(v => v || null),
});
