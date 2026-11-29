import type { SoftDeletableEntity } from './common';

export type FuelType = 'Petrol' | 'Electric' | 'Other';

export interface Customer extends SoftDeletableEntity {
  name: string;
  mobile: string;
  alternateMobile: string | null;
  address: string;
  bikeOwnerName: string | null;
  openingDuePaise: number;
  totalSpentPaise: number;
  outstandingPaise: number;
}

export interface Bike extends SoftDeletableEntity {
  customerId: string;
  brand: string;
  model: string;
  registrationNumber: string;
  normalizedRegNumber: string;
  color: string;
  fuelType: FuelType;
  currentOdometerKm: number;
  lastServiceDate: string | null;
  nextServiceDueDate: string | null;
  serviceIntervalDays: number | null;
}

