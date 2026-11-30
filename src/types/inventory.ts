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
  'Set',
  'Pair',
  'Box',
  'Packet',
  'Carton',
  'Bottle',
  'Kit',
  'Litre',
  'Meter',
  'Custom',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
export type ProductUnit = (typeof PRODUCT_UNITS)[number];
export type ProductStatus = 'Active' | 'Inactive' | 'Archived';

export interface ProductPackagingUnit {
  id: string;
  unitName: string;
  /** Number of base units in 1 of this unit (e.g. 1 Carton = 40 Pieces => 40) */
  conversionToBase: number;
  isDefaultPurchase?: boolean;
  isDefaultSale?: boolean;
  allowFractions?: boolean;
}

export type IdentifierType =
  | 'barcode'
  | 'qr'
  | 'partNumber'
  | 'oemPartNumber'
  | 'supplierCode'
  | 'sku';

export interface ProductIdentifier {
  id: string;
  productId: string;
  type: IdentifierType;
  value: string;
  normalizedValue: string;
  label: string;
  rawPayload?: string;
  createdAt: string;
}

export interface Product extends SoftDeletableEntity {
  name: string;
  sku: string;
  internalCode?: string;
  category: string;
  subcategory?: string;
  brand: string;
  manufacturer?: string;
  status?: ProductStatus;
  imageUrl?: string | null;
  vehicleCompatibility?: string;
  applicableModels?: string[];
  /** Weighted average purchase cost per base unit in integer paise */
  purchasePricePaise: number;
  lastPurchasePricePaise: number;
  sellingPricePaise: number;
  mrpPaise?: number;
  wholesalePricePaise?: number;
  discountPercent?: number;
  gstRatePercent?: number;
  taxInclusive?: boolean;
  /** Authoritative stock balance in base unit */
  currentStock: number;
  minStockLevel: number;
  reorderLevel?: number;
  idealStockLevel?: number;
  /** Base unit name (e.g. Piece, Bottle, Litre) */
  unit: string;
  allowFractionalStock?: boolean;
  trackBatches?: boolean;
  packagingUnits?: ProductPackagingUnit[];
  supplierId: string | null;
  description: string;
  barcode: string | null;
  additionalBarcodes?: string[];
  qrCode?: string | null;
  partNumber?: string;
  oemPartNumber?: string;
  alternatePartNumbers?: string[];
  supplierProductCode?: string;
}

export type StockMovementType =
  | 'OpeningStock'
  | 'Purchase'
  | 'PurchaseReturn'
  | 'Sale'
  | 'SalesReturn'
  | 'JobCardDeduct'
  | 'JobCardReversal'
  | 'CustomerReturn'
  | 'ManualIncrease'
  | 'ManualDecrease'
  | 'DamagedExpired'
  | 'StockTransfer'
  | 'StockAuditAdjustment';

export interface StockMovement {
  id: string;
  productId: string;
  productName?: string;
  sku?: string;
  type: StockMovementType;
  /** Signed delta in base units (+ for inward, - for outward) */
  quantityDelta: number;
  unitName?: string;
  originalQuantity?: number;
  conversionFactorSnapshot?: number;
  previousStock?: number;
  newStock?: number;
  unitCostPaise: number;
  totalCostPaise?: number;
  referenceType?:
    | 'Purchase'
    | 'Sale'
    | 'JobCard'
    | 'Return'
    | 'Audit'
    | 'Adjustment'
    | 'Transfer'
    | 'Opening';
  referenceId: string | null;
  referenceNumber?: string;
  batchId?: string | null;
  reason: string;
  notes?: string;
  createdBy?: string;
  idempotencyKey?: string;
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

export interface InventoryBatch {
  id: string;
  productId: string;
  productName: string;
  batchNumber: string;
  mfgDate: string | null;
  expiryDate: string | null;
  purchaseRef: string | null;
  supplierId: string | null;
  supplierName: string;
  quantityBase: number;
  remainingBase: number;
  unitCostPaise: number;
  mrpPaise: number;
  createdAt: string;
  updatedAt: string;
}

export interface StockAuditItem {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  systemStock: number;
  countedStock: number;
  difference: number;
  unitCostPaise: number;
  reason: string;
}

export interface StockAuditSession {
  id: string;
  auditNumber: string;
  title: string;
  status: 'Draft' | 'PendingApproval' | 'Approved' | 'Rejected';
  scopeType: 'All' | 'Category' | 'Selected';
  categoryFilter: string;
  items: StockAuditItem[];
  requiresApproval: boolean;
  createdBy: string;
  approvedBy: string | null;
  approvedAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventorySettings {
  id: 'inventory';
  allowNegativeStock: boolean;
  requireAuditApproval: boolean;
  requireAdjustmentApproval: boolean;
  defaultMinStockLevel: number;
  defaultGstRatePercent: number;
  costingMethod: 'WeightedAverage';
  enableBatchTracking: boolean;
  updatedAt: string;
}
