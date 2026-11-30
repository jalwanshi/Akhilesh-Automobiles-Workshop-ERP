import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { exportRowsToCsv, parseExcelFile } from '@/lib/excel';
import { allocateSequenceInTransaction } from '@/services/numberingService';
import type { Product, StockMovement, StockMovementType } from '@/types/inventory';
import type { JobCardPartItem } from '@/types/jobCard';
import type { CashbookEntry } from '@/types/finance';
import type {
  PurchaseRecord,
  Supplier,
  SupplierPayment,
  SupplierPaymentMethod,
} from '@/types/supplier';
import { calculateWeightedAverageCostPaise, generateSkuCode } from './inventoryCosting';

export interface ProductInput {
  name: string;
  sku: string;
  category: string;
  brand: string;
  purchasePricePaise: number;
  sellingPricePaise: number;
  currentStock: number;
  minStockLevel: number;
  unit: string;
  supplierId: string | null;
  description: string;
  barcode: string | null;
}

export async function listProducts(): Promise<Product[]> {
  if (!firestoreDb) {
    return (await db.products.toArray()).filter((p) => !p.isDeleted);
  }
  const snap = await getDocs(query(collection(firestoreDb, 'products'), orderBy('name', 'asc')));
  const items = snap.docs.map((d) => d.data() as Product).filter((p) => !p.isDeleted);
  await db.products.bulkPut(items);
  return items;
}

export async function saveProduct(
  input: ProductInput,
  existing?: Product | null,
): Promise<Product> {
  if (input.purchasePricePaise < 0 || input.sellingPricePaise < 0) {
    throw new Error('Purchase and selling prices cannot be negative.');
  }

  const skuClean = (input.sku.trim() || generateSkuCode(input.name)).toUpperCase();
  const barcodeClean = input.barcode?.trim() || null;
  const all = await listProducts();
  const duplicateSku = all.find(
    (p) => p.sku.toUpperCase() === skuClean && p.id !== existing?.id,
  );
  if (duplicateSku) {
    throw new Error(`SKU "${skuClean}" is already assigned to ${duplicateSku.name}.`);
  }
  if (barcodeClean) {
    const duplicateBarcode = all.find(
      (p) =>
        p.barcode &&
        p.barcode.trim().toLowerCase() === barcodeClean.toLowerCase() &&
        p.id !== existing?.id,
    );
    if (duplicateBarcode) {
      throw new Error(
        `Barcode "${barcodeClean}" is already assigned to ${duplicateBarcode.name} (${duplicateBarcode.sku}).`,
      );
    }
  }

  const now = new Date().toISOString();
  const product: Product = existing
    ? {
        ...existing,
        ...input,
        name: input.name.trim(),
        sku: skuClean,
        brand: input.brand.trim(),
        description: input.description.trim(),
        barcode: input.barcode?.trim() || null,
        lastPurchasePricePaise:
          input.purchasePricePaise !== existing.purchasePricePaise
            ? input.purchasePricePaise
            : existing.lastPurchasePricePaise,
        updatedAt: now,
        _version: existing._version + 1,
      }
    : {
        id: crypto.randomUUID(),
        ...input,
        name: input.name.trim(),
        sku: skuClean,
        brand: input.brand.trim(),
        description: input.description.trim(),
        barcode: input.barcode?.trim() || null,
        lastPurchasePricePaise: input.purchasePricePaise,
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
        _version: 1,
      };

  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'products', product.id), product);
  }
  await db.products.put(product);
  return product;
}

export async function softDeleteProduct(productId: string): Promise<void> {
  const now = new Date().toISOString();
  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'products', productId), {
      isDeleted: true,
      deletedAt: now,
      updatedAt: now,
    });
  }
  await db.products.update(productId, { isDeleted: true, deletedAt: now, updatedAt: now });
}

export async function listDeletedProducts(): Promise<Product[]> {
  if (!firestoreDb) {
    return (await db.products.toArray()).filter((p) => p.isDeleted);
  }
  const snap = await getDocs(query(collection(firestoreDb, 'products'), orderBy('name', 'asc')));
  const items = snap.docs.map((d) => d.data() as Product);
  await db.products.bulkPut(items);
  return items.filter((p) => p.isDeleted);
}

export async function restoreProduct(productId: string): Promise<void> {
  const now = new Date().toISOString();
  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'products', productId), {
      isDeleted: false,
      deletedAt: null,
      updatedAt: now,
    });
  }
  await db.products.update(productId, { isDeleted: false, deletedAt: null, updatedAt: now });
}

export async function assignBarcodeToProduct(product: Product, rawBarcode: string): Promise<Product> {
  const barcode = rawBarcode.trim();
  if (!barcode) throw new Error('Barcode cannot be empty.');
  return saveProduct(
    {
      name: product.name,
      sku: product.sku,
      category: product.category,
      brand: product.brand,
      purchasePricePaise: product.purchasePricePaise,
      sellingPricePaise: product.sellingPricePaise,
      currentStock: product.currentStock,
      minStockLevel: product.minStockLevel,
      unit: product.unit,
      supplierId: product.supplierId,
      description: product.description,
      barcode,
    },
    product,
  );
}

export async function adjustStock(input: {
  product: Product;
  type: Extract<StockMovementType, 'ManualIncrease' | 'ManualDecrease' | 'DamagedExpired'>;
  quantity: number;
  reason: string;
}): Promise<Product> {
  if (input.quantity <= 0) throw new Error('Adjustment quantity must be greater than 0.');
  if (!input.reason.trim()) throw new Error('Mandatory reason is required for stock adjustments.');

  const delta = input.type === 'ManualIncrease' ? input.quantity : -input.quantity;
  const now = new Date().toISOString();
  const movementId = crypto.randomUUID();

  if (firestoreDb) {
    const updatedProduct = await runTransaction(firestoreDb, async (tx) => {
      const prodRef = doc(firestoreDb!, 'products', input.product.id);
      const snap = await tx.get(prodRef);
      if (!snap.exists()) throw new Error('Product not found.');
      const cur = snap.data() as Product;
      const nextStock = cur.currentStock + delta;

      const movement: StockMovement = {
        id: movementId,
        productId: cur.id,
        productName: cur.name,
        type: input.type,
        quantityDelta: delta,
        previousStock: cur.currentStock,
        newStock: nextStock,
        unitCostPaise: cur.lastPurchasePricePaise || cur.purchasePricePaise,
        referenceId: null,
        reason: input.reason.trim(),
        createdBy: 'Owner',
        createdAt: now,
      };

      tx.set(doc(firestoreDb!, 'stockMovements', movementId), movement);
      tx.update(prodRef, {
        currentStock: nextStock,
        updatedAt: now,
        _version: cur._version + 1,
      });

      return { ...cur, currentStock: nextStock, updatedAt: now, _version: cur._version + 1 };
    });

    await db.products.put(updatedProduct);
    return updatedProduct;
  }

  const nextProduct: Product = {
    ...input.product,
    currentStock: input.product.currentStock + delta,
    updatedAt: now,
    _version: input.product._version + 1,
  };
  await db.products.put(nextProduct);
  return nextProduct;
}

/**
 * Idempotently deducts spare parts used on a Job Card.
 * Deterministic movement ID `sm_jc_<jobCardId>_<productId>` guarantees single deduction even on retries/sync.
 * Washing chemicals (`Washing Shampoo & Chemicals`) are skipped (manual deduction only).
 */
export async function deductPartsForJobCardIdempotent(
  jobCardId: string,
  parts: JobCardPartItem[],
): Promise<void> {
  if (!firestoreDb || parts.length === 0) return;

  const now = new Date().toISOString();
  await runTransaction(firestoreDb, async (tx) => {
    for (const part of parts) {
      if (part.quantity <= 0) continue;
      const movementId = `sm_jc_${jobCardId}_${part.productId}`;
      const movRef = doc(firestoreDb!, 'stockMovements', movementId);
      const movSnap = await tx.get(movRef);
      if (movSnap.exists()) {
        // Already deducted — idempotent skip
        continue;
      }

      const prodRef = doc(firestoreDb!, 'products', part.productId);
      const prodSnap = await tx.get(prodRef);
      if (!prodSnap.exists()) continue;

      const prod = prodSnap.data() as Product;
      if (prod.category === 'Washing Shampoo & Chemicals') {
        // Washing chemicals are manual deduction only
        continue;
      }

      const unitCost =
        prod.currentStock <= 0
          ? prod.lastPurchasePricePaise || prod.purchasePricePaise
          : prod.purchasePricePaise;

      const movement: StockMovement = {
        id: movementId,
        productId: prod.id,
        productName: prod.name,
        type: 'JobCardDeduct',
        quantityDelta: -part.quantity,
        previousStock: prod.currentStock,
        newStock: prod.currentStock - part.quantity,
        unitCostPaise: unitCost,
        referenceId: jobCardId,
        reason: `Used in Job Card`,
        createdBy: 'System',
        createdAt: now,
      };

      tx.set(movRef, movement);
      tx.update(prodRef, {
        currentStock: prod.currentStock - part.quantity,
        updatedAt: now,
        _version: prod._version + 1,
      });
    }
  });
}

export async function listStockMovements(productId?: string): Promise<StockMovement[]> {
  if (!firestoreDb) return [];
  const q = productId
    ? query(
        collection(firestoreDb, 'stockMovements'),
        where('productId', '==', productId),
        orderBy('createdAt', 'desc'),
        limit(50),
      )
    : query(collection(firestoreDb, 'stockMovements'), orderBy('createdAt', 'desc'), limit(50));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as StockMovement);
}

export function exportInventoryToCsv(products: Product[]): void {
  const rows = products.map((p) => ({
    Name: p.name,
    SKU: p.sku,
    Category: p.category,
    Brand: p.brand,
    PurchasePriceINR: (p.purchasePricePaise / 100).toFixed(2),
    SellingPriceINR: (p.sellingPricePaise / 100).toFixed(2),
    CurrentStock: p.currentStock,
    MinStockLevel: p.minStockLevel,
    Unit: p.unit,
    Barcode: p.barcode ?? '',
  }));
  exportRowsToCsv(`akhilesh-inventory-${new Date().toISOString().slice(0, 10)}.csv`, rows);
}

export async function importProductsFromExcel(file: File): Promise<number> {
  const rows = await parseExcelFile(file);
  if (rows.length < 2) {
    throw new Error('Excel file must contain a header row and at least one product row.');
  }
  let importedCount = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const name = String(r[0] ?? '').trim();
    if (!name) continue;
    const sku = String(r[1] ?? '').trim() || generateSkuCode(name);
    const category = String(r[2] ?? 'Other Spare Parts').trim();
    const brand = String(r[3] ?? 'Generic').trim();
    const purchasePricePaise = Math.round((Number(r[4]) || 0) * 100);
    const sellingPricePaise = Math.round((Number(r[5]) || 0) * 100);
    const currentStock = Number(r[6]) || 0;
    const minStockLevel = Number(r[7]) || 5;
    const unit = String(r[8] ?? 'Piece').trim();

    await saveProduct({
      name,
      sku,
      category,
      brand,
      purchasePricePaise,
      sellingPricePaise,
      currentStock,
      minStockLevel,
      unit,
      supplierId: null,
      description: '',
      barcode: r[9] ? String(r[9]) : null,
    });
    importedCount += 1;
  }
  return importedCount;
}

export interface ExcelPreviewRow {
  rowNumber: number;
  name: string;
  sku: string;
  category: string;
  brand: string;
  purchasePricePaise: number;
  sellingPricePaise: number;
  currentStock: number;
  minStockLevel: number;
  unit: string;
  barcode: string | null;
  error: string | null;
}

export async function previewExcelImport(file: File): Promise<ExcelPreviewRow[]> {
  const rows = await parseExcelFile(file);
  if (rows.length < 2) {
    throw new Error('Excel file must contain a header row and at least one product row.');
  }

  const existing = await listProducts();
  const seenSkus = new Set(existing.map((p) => p.sku.toUpperCase()));
  const seenBarcodes = new Set(
    existing.map((p) => p.barcode?.trim().toLowerCase()).filter(Boolean) as string[],
  );

  const preview: ExcelPreviewRow[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const name = String(r[0] ?? '').trim();
    const rawSku = String(r[1] ?? '').trim();
    const sku = (rawSku || (name ? generateSkuCode(name) : '')).toUpperCase();
    const category = String(r[2] ?? 'Other Spare Parts').trim() || 'Other Spare Parts';
    const brand = String(r[3] ?? 'Generic').trim() || 'Generic';
    const purchasePricePaise = Math.round((Number(r[4]) || 0) * 100);
    const sellingPricePaise = Math.round((Number(r[5]) || 0) * 100);
    const currentStock = Number(r[6]) || 0;
    const minStockLevel = Number(r[7]) || 5;
    const unit = String(r[8] ?? 'Piece').trim() || 'Piece';
    const barcode = r[9] ? String(r[9]).trim() || null : null;

    let error: string | null = null;
    if (!name) {
      error = 'Product Name is required.';
    } else if (purchasePricePaise < 0 || sellingPricePaise < 0) {
      error = 'Prices cannot be negative.';
    } else if (seenSkus.has(sku)) {
      error = `Duplicate SKU "${sku}".`;
    } else if (barcode && seenBarcodes.has(barcode.toLowerCase())) {
      error = `Duplicate Barcode "${barcode}".`;
    }

    if (!error) {
      seenSkus.add(sku);
      if (barcode) seenBarcodes.add(barcode.toLowerCase());
    }

    preview.push({
      rowNumber: i + 1,
      name,
      sku,
      category,
      brand,
      purchasePricePaise,
      sellingPricePaise,
      currentStock,
      minStockLevel,
      unit,
      barcode,
      error,
    });
  }
  return preview;
}

export async function confirmExcelImport(validRows: ExcelPreviewRow[]): Promise<number> {
  let count = 0;
  for (const row of validRows) {
    if (row.error) continue;
    await saveProduct({
      name: row.name,
      sku: row.sku,
      category: row.category,
      brand: row.brand,
      purchasePricePaise: row.purchasePricePaise,
      sellingPricePaise: row.sellingPricePaise,
      currentStock: row.currentStock,
      minStockLevel: row.minStockLevel,
      unit: row.unit,
      supplierId: null,
      description: '',
      barcode: row.barcode,
    });
    count += 1;
  }
  return count;
}

export interface ScanStockInLine {
  product: Product;
  quantity: number;
  purchasePricePaise: number;
}

/**
 * Confirms a multi-product Scan & Add Stock batch idempotently.
 * - If supplierId is provided (online), records a full transactional Supplier Purchase (AA-PUR-...) + Weighted Avg Cost.
 * - If no supplier is selected, records idempotent ManualIncrease stock movements + Weighted Avg Cost.
 */
export async function confirmScanStockInBatch(input: {
  batchId: string;
  items: ScanStockInLine[];
  supplierId: string | null;
  supplierName: string;
  billNumber: string;
  immediatePaidPaise: number;
  paymentMode: SupplierPaymentMethod;
  note: string;
}): Promise<{ movementCount: number; purchaseNumber: string | null }> {
  if (!firestoreDb) {
    throw new Error('Scan & Add Stock confirmation requires cloud connectivity.');
  }
  if (input.items.length === 0) {
    throw new Error('Add at least one scanned product to confirm stock-in.');
  }

  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  if (input.supplierId) {
    if (!navigator.onLine) {
      throw new Error('Supplier purchases are ONLINE ONLY. Connect to the internet first.');
    }
    const totalAmountPaise = input.items.reduce(
      (s, it) => s + it.quantity * it.purchasePricePaise,
      0,
    );
    const paid = Math.min(Math.max(0, input.immediatePaidPaise), totalAmountPaise);
    const purchaseId = `scan_pur_${input.batchId}`;

    const purchaseNumber = await runTransaction(firestoreDb, async (tx) => {
      const purRef = doc(firestoreDb!, 'purchases', purchaseId);
      const existingPur = await tx.get(purRef);
      if (existingPur.exists()) {
        return String(existingPur.data().purchaseNumber ?? '');
      }

      const supRef = doc(firestoreDb!, 'suppliers', input.supplierId!);
      const supSnap = await tx.get(supRef);
      if (!supSnap.exists()) throw new Error('Selected supplier not found.');
      const sup = supSnap.data() as Supplier;

      const purNum = await allocateSequenceInTransaction(tx, 'purchase');
      const prodSnaps = await Promise.all(
        input.items.map((it) => tx.get(doc(firestoreDb!, 'products', it.product.id))),
      );

      input.items.forEach((it, idx) => {
        const snap = prodSnaps[idx];
        if (!snap.exists()) return;
        const prod = snap.data() as Product;
        const nextAvgCost =
          it.purchasePricePaise > 0
            ? calculateWeightedAverageCostPaise(
                prod.currentStock,
                prod.purchasePricePaise,
                it.quantity,
                it.purchasePricePaise,
              )
            : prod.purchasePricePaise;
        const nextStock = prod.currentStock + it.quantity;

        tx.update(doc(firestoreDb!, 'products', prod.id), {
          currentStock: nextStock,
          purchasePricePaise: nextAvgCost,
          lastPurchasePricePaise: it.purchasePricePaise || prod.lastPurchasePricePaise,
          updatedAt: now,
          _version: prod._version + 1,
        });

        const movId = `sm_scan_${input.batchId}_${prod.id}`;
        const movement: StockMovement = {
          id: movId,
          productId: prod.id,
          productName: prod.name,
          type: 'Purchase',
          quantityDelta: it.quantity,
          previousStock: prod.currentStock,
          newStock: nextStock,
          unitCostPaise: it.purchasePricePaise || prod.purchasePricePaise,
          referenceId: purchaseId,
          reason: `Scan Stock-In (${purNum})`,
          createdBy: 'Owner',
          createdAt: now,
        };
        tx.set(doc(firestoreDb!, 'stockMovements', movId), movement);
      });

      const remaining = totalAmountPaise - paid;
      const purchase: PurchaseRecord = {
        id: purchaseId,
        purchaseNumber: purNum,
        supplierId: sup.id,
        supplierName: sup.name,
        purchaseDate: today,
        invoiceNumber: input.billNumber.trim() || `SCAN-${purNum}`,
        items: input.items.map((it) => ({
          productId: it.product.id,
          productName: it.product.name,
          sku: it.product.sku,
          quantity: it.quantity,
          purchaseRatePaise: it.purchasePricePaise,
          lineTotalPaise: it.quantity * it.purchasePricePaise,
        })),
        notes: input.note.trim() || 'Scan & Add Stock',
        totalAmountPaise,
        paidAmountPaise: paid,
        remainingPayablePaise: remaining,
        status: remaining === 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid',
        createdAt: now,
        updatedAt: now,
      };
      tx.set(purRef, purchase);

      tx.update(supRef, {
        totalPurchasesPaise: sup.totalPurchasesPaise + totalAmountPaise,
        totalPaidPaise: sup.totalPaidPaise + paid,
        payableBalancePaise: sup.payableBalancePaise + remaining,
        lastPurchaseDate: today,
        updatedAt: now,
        _version: sup._version + 1,
      });

      if (paid > 0) {
        const spayId = `spay_${input.batchId}`;
        const spay: SupplierPayment = {
          id: spayId,
          supplierId: sup.id,
          supplierName: sup.name,
          purchaseId,
          purchaseNumber: purNum,
          amountPaise: paid,
          method: input.paymentMode,
          paidAt: now,
          notes: `Immediate payment for ${purNum}`,
          createdAt: now,
        };
        tx.set(doc(firestoreDb!, 'supplierPayments', spayId), spay);

        const cbId = `cb_spay_${spayId}`;
        const cb: CashbookEntry = {
          id: cbId,
          entryDate: now,
          direction: 'Out',
          account: input.paymentMode === 'Cash' ? 'Cash' : input.paymentMode === 'UPI' ? 'UPI' : 'Bank',
          amountPaise: paid,
          sourceType: 'SupplierPayment',
          sourceId: spayId,
          description: `Supplier payment (${sup.name}) — ${purNum}`,
          createdAt: now,
        };
        tx.set(doc(firestoreDb!, 'cashbookEntries', cbId), cb);
      }

      return purNum;
    });

    return { movementCount: input.items.length, purchaseNumber };
  }

  // Quick Stock-In without Supplier
  await runTransaction(firestoreDb, async (tx) => {
    for (const it of input.items) {
      const movId = `sm_scan_${input.batchId}_${it.product.id}`;
      const movRef = doc(firestoreDb!, 'stockMovements', movId);
      const movSnap = await tx.get(movRef);
      if (movSnap.exists()) continue;

      const prodRef = doc(firestoreDb!, 'products', it.product.id);
      const prodSnap = await tx.get(prodRef);
      if (!prodSnap.exists()) continue;
      const prod = prodSnap.data() as Product;
      const nextStock = prod.currentStock + it.quantity;
      const nextAvgCost =
        it.purchasePricePaise > 0
          ? calculateWeightedAverageCostPaise(
              prod.currentStock,
              prod.purchasePricePaise,
              it.quantity,
              it.purchasePricePaise,
            )
          : prod.purchasePricePaise;

      tx.update(prodRef, {
        currentStock: nextStock,
        purchasePricePaise: nextAvgCost,
        lastPurchasePricePaise: it.purchasePricePaise || prod.lastPurchasePricePaise,
        updatedAt: now,
        _version: prod._version + 1,
      });

      const movement: StockMovement = {
        id: movId,
        productId: prod.id,
        productName: prod.name,
        type: 'ManualIncrease',
        quantityDelta: it.quantity,
        previousStock: prod.currentStock,
        newStock: nextStock,
        unitCostPaise: it.purchasePricePaise || prod.purchasePricePaise,
        referenceId: input.batchId,
        reason: input.note.trim() || 'Scan & Add Stock',
        createdBy: 'Owner',
        createdAt: now,
      };
      tx.set(movRef, movement);
    }
  });

  return { movementCount: input.items.length, purchaseNumber: null };
}

