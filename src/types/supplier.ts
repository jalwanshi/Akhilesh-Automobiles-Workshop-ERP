import type { SoftDeletableEntity } from './common';

export interface Supplier extends SoftDeletableEntity {
  name: string;
  mobile: string;
  address: string;
  gstNumber: string | null;
  openingBalancePaise: number; // Always starts at 0
  payableBalancePaise: number;
  totalPurchasesPaise: number;
  totalPaidPaise: number;
  lastPurchaseDate: string | null;
}

export interface PurchaseLineItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitName?: string;
  conversionFactor?: number;
  baseQuantity?: number;
  purchaseRatePaise: number;
  lineTotalPaise: number;
}

export interface PurchaseRecord {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  purchaseDate: string;
  invoiceNumber: string;
  items: PurchaseLineItem[];
  notes: string;
  totalAmountPaise: number;
  paidAmountPaise: number;
  remainingPayablePaise: number;
  status: 'Unpaid' | 'Partial' | 'Paid';
  createdAt: string;
  updatedAt: string;
}

export type SupplierPaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer';

export interface SupplierPayment {
  id: string;
  supplierId: string;
  supplierName: string;
  purchaseId: string | null;
  purchaseNumber: string | null;
  amountPaise: number;
  method: SupplierPaymentMethod;
  paidAt: string;
  notes: string;
  createdAt: string;
}

