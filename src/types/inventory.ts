import type { SoftDeletableEntity } from './common';

export const PRODUCT_CATEGORIES = [
  'Engine Oil & Lubricants',
  'Brake Shoes / Pads',
  'Air Filters',
  'Oil Filters',
  'Clutch Plates & Cables',
  'Chain & Sprocket Kits',
  'Tyres & Tubes',
  'Battery',
  'Electrical Parts',
  'Bike Accessories',
  'Washing Shampoo & Chemicals',
  'Cleaning Materials',
  'Other Spare Parts',
] as const;

export const PRODUCT_UNITS = [
  'Piece',
  'Litre',
  'Set',
  'Box',
  'Pair',
  'Packet',
  'Bottle',
  'Meter',
  'Custom',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export interface Product extends SoftDeletableEntity {
  name: string;
  sku: string;
  category: string;
  brand: string;
  purchasePricePaise: number;
  lastPurchasePricePaise: number;
  sellingPricePaise: number;
  currentStock: number;
  minStockLevel: number;
  unit: string;
  supplierId: string | null;
  description: string;
  barcode: string | null;
}

export type StockMovementType =
  | 'Purchase'
  | 'JobCardDeduct'
  | 'CustomerReturn'
  | 'ManualIncrease'
  | 'ManualDecrease'
  | 'DamagedExpired';

export interface StockMovement {
  id: string;
  productId: string;
  productName?: string;
  type: StockMovementType;
  quantityDelta: number;
  previousStock?: number;
  newStock?: number;
  unitCostPaise: number;
  referenceId: string | null;
  reason: string;
  createdBy?: string;
  createdAt: string;
}

export interface InventoryCategory {
  id: string;
  name: string;
  normalizedName: string;
  description: string;
  icon: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}
