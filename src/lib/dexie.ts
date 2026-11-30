import Dexie, { type Table } from 'dexie';
import type { Bike, Customer } from '@/types/customer';
import type { WashingPackage, WorkshopService } from '@/types/service';
import type { JobCard } from '@/types/jobCard';
import type {
  InventoryBatch,
  InventoryCategory,
  Product,
  ProductIdentifier,
  StockAuditSession,
  StockMovement,
} from '@/types/inventory';
import type { Supplier } from '@/types/supplier';
import type { ErpNotification } from '@/types/notification';
import type { Invoice } from '@/types/billing';
import type { PaymentRecord } from '@/types/payment';
import type { ExpenseRecord } from '@/types/finance';

export interface SyncOutboxItem {
  operationId: string;
  entityType:
    | 'customers'
    | 'bikes'
    | 'jobCards'
    | 'invoices'
    | 'payments'
    | 'expenses'
    | 'products'
    | 'stockMovements';
  documentId: string;
  action: 'create' | 'update' | 'statusChange' | 'stockAdjust';
  payload: Record<string, unknown>;
  baseVersion: number;
  deviceId: string;
  createdAt: string;
  retryCount: number;
  status: 'pending' | 'syncing' | 'failed' | 'conflict';
  errorMessage: string | null;
}

export interface SyncConflictRecord {
  id: string;
  collection: string;
  documentId: string;
  localData: Record<string, unknown>;
  serverData: Record<string, unknown>;
  deviceId: string;
  detectedAt: string;
  resolved: boolean;
  resolution: 'keepLocal' | 'keepServer' | 'merged' | null;
  conflictReason?: string;
}

export interface LocalMetaRecord {
  key: string;
  value: unknown;
}

class WorkshopDatabase extends Dexie {
  syncOutbox!: Table<SyncOutboxItem, string>;
  syncConflicts!: Table<SyncConflictRecord, string>;
  localMeta!: Table<LocalMetaRecord, string>;
  customers!: Table<Customer, string>;
  bikes!: Table<Bike, string>;
  services!: Table<WorkshopService, string>;
  washingPackages!: Table<WashingPackage, string>;
  jobCards!: Table<JobCard, string>;
  invoices!: Table<Invoice, string>;
  payments!: Table<PaymentRecord, string>;
  expenses!: Table<ExpenseRecord, string>;
  products!: Table<Product, string>;
  productIdentifiers!: Table<ProductIdentifier, string>;
  categories!: Table<InventoryCategory, string>;
  stockMovements!: Table<StockMovement, string>;
  inventoryBatches!: Table<InventoryBatch, string>;
  stockAudits!: Table<StockAuditSession, string>;
  suppliers!: Table<Supplier, string>;
  notifications!: Table<ErpNotification, string>;

  constructor() {
    super('AkhileshAutomobilesERP');
    this.version(9).stores({
      syncOutbox: 'operationId, entityType, documentId, status, createdAt',
      syncConflicts: 'id, collection, documentId, resolved, detectedAt',
      localMeta: 'key',
      customers: 'id, mobile, name, isDeleted, updatedAt',
      bikes: 'id, customerId, normalizedRegNumber, isDeleted, updatedAt',
      services: 'id, name, category, isActive, isDeleted',
      washingPackages: 'id, name, isActive, isDeleted',
      jobCards: 'id, jobCardNumber, customerId, bikeId, status, isDeleted, createdAt',
      invoices: 'id, invoiceNumber, jobCardId, customerId, paymentStatus, createdAt',
      payments: 'id, receiptNumber, invoiceId, customerId, paidAt',
      expenses: 'id, category, expenseDate, mode',
      products: 'id, sku, partNumber, barcode, name, category, status, isDeleted',
      productIdentifiers: 'id, productId, type, normalizedValue',
      categories: 'id, normalizedName, isArchived',
      stockMovements: 'id, productId, type, referenceId, batchId, createdAt',
      inventoryBatches: 'id, productId, batchNumber, expiryDate, createdAt',
      stockAudits: 'id, auditNumber, status, createdAt',
      suppliers: 'id, name, mobile, isDeleted',
      notifications: 'id, type, read, createdAt',
    });
  }
}

export const db = new WorkshopDatabase();
