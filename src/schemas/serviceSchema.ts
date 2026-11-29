import { z } from 'zod';

export const serviceFormSchema = z.object({
  name: z.string().trim().min(2, 'Service name is required'),
  category: z.enum(['Repair', 'Washing', 'Maintenance', 'Sales', 'Other']),
  defaultRateRupees: z
    .string()
    .trim()
    .refine((v) => v !== '' && !Number.isNaN(Number(v)) && Number(v) >= 0, {
      message: 'Enter a valid rate (0 or higher)',
    }),
  allowManualPrice: z.boolean(),
  isActive: z.boolean(),
});

export type ServiceFormValues = z.infer<typeof serviceFormSchema>;

export const washingPackageFormSchema = z.object({
  name: z.string().trim().min(2, 'Package name is required'),
  description: z.string().trim().min(2, 'Description is required'),
  chargeRupees: z
    .string()
    .trim()
    .refine((v) => v !== '' && !Number.isNaN(Number(v)) && Number(v) >= 0, {
      message: 'Enter a valid washing charge',
    }),
  isActive: z.boolean(),
});

export type WashingPackageFormValues = z.infer<typeof washingPackageFormSchema>;

