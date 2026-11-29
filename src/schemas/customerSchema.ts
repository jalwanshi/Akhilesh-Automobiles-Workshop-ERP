import { z } from 'zod';

const indianMobileRegex = /^[6-9]\d{9}$/;

export const customerFormSchema = z.object({
  name: z.string().trim().min(2, 'Customer name must be at least 2 characters'),
  mobile: z
    .string()
    .trim()
    .regex(indianMobileRegex, 'Enter a valid 10-digit Indian mobile number'),
  alternateMobile: z
    .string()
    .trim()
    .refine((v) => v === '' || indianMobileRegex.test(v), {
      message: 'Alternate mobile must be a valid 10-digit number',
    }),
  address: z.string().trim().min(2, 'Address is required'),
  bikeOwnerName: z.string().trim(),
  openingDueRupees: z
    .string()
    .trim()
    .refine((v) => v === '' || (!Number.isNaN(Number(v)) && Number(v) >= 0), {
      message: 'Opening due must be 0 or a positive amount',
    }),
});

export type CustomerFormValues = z.infer<typeof customerFormSchema>;

export const bikeFormSchema = z.object({
  brand: z.string().trim().min(2, 'Bike brand/company is required'),
  model: z.string().trim().min(1, 'Bike model is required'),
  registrationNumber: z
    .string()
    .trim()
    .min(4, 'Enter a valid vehicle registration number')
    .max(20, 'Registration number is too long'),
  color: z.string().trim().min(2, 'Bike colour is required'),
  fuelType: z.enum(['Petrol', 'Electric', 'Other']),
  currentOdometerKm: z
    .number({ invalid_type_error: 'Enter valid odometer KM' })
    .min(0, 'Odometer KM cannot be negative'),
});

export type BikeFormValues = z.infer<typeof bikeFormSchema>;

