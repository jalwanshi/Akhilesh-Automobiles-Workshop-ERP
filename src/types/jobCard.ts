import type { SoftDeletableEntity } from './common';

export type JobCardStatus =
  | 'Received'
  | 'Pending'
  | 'In Progress'
  | 'Washing'
  | 'Ready'
  | 'Delivered'
  | 'Cancelled';

export type FuelLevel = 'Empty' | 'Reserve' | 'Quarter' | 'Half' | 'Three-Quarter' | 'Full';

export interface ReceivingCondition {
  fuelLevel: FuelLevel;
  existingDamage: string;
  complaintAndWorkDescription: string;
  accessories: string;
  keyReceived: boolean;
  notes: string;
}

export interface JobCardServiceItem {
  serviceId: string;
  name: string;
  ratePaise: number;
  isWashingPackage: boolean;
  isCustom: boolean;
}

export interface JobCardLabourEntry {
  id: string;
  description: string;
  amountPaise: number;
}

export interface JobCardPartItem {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitName?: string;
  conversionFactor?: number;
  baseQuantity?: number;
  unitCostPaise: number;
  sellingRatePaise: number;
  totalPaise: number;
  stockDeducted: boolean;
}

export interface JobCardStatusEvent {
  status: JobCardStatus;
  timestamp: string;
  note: string;
}

export interface JobCard extends SoftDeletableEntity {
  jobCardNumber: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  bikeId: string;
  bikeRegNumber: string;
  bikeModelLabel: string;
  reworkOfJobCardId: string | null;
  status: JobCardStatus;
  receivingCondition: ReceivingCondition;
  selectedServices: JobCardServiceItem[];
  labourEntries: JobCardLabourEntry[];
  partsUsed: JobCardPartItem[];
  discountPaise: number;
  totalAmountPaise: number;
  expectedDeliveryDate: string | null;
  deliveredAt: string | null;
  deliveredBy: string | null;
  invoiceId: string | null;
  statusTimeline: JobCardStatusEvent[];
}

