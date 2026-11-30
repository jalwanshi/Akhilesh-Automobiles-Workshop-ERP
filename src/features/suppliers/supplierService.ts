import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { allocateSequenceInTransaction } from '@/services/numberingService';
import { calculateWeightedAverageCostPaise } from '@/features/inventory/inventoryCosting';
import type { Product, StockMovement } from '@/types/inventory';
import type {
  PurchaseLineItem,
  PurchaseRecord,
  Supplier,
  SupplierPayment,
  SupplierPaymentMethod,
} from '@/types/supplier';

function assertOnline(): void {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Suppliers & Purchases is ONLINE ONLY. Connect to the internet to proceed.');
  }
  if (!firestoreDb) {
    throw new Error('Firestore is not configured.');
  }
}

export async function listSuppliers(): Promise<Supplier[]> {
  if (!firestoreDb || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return (await db.suppliers.toArray()).filter((s) => !s.isDeleted);
  }
  const snap = await getDocs(query(collection(firestoreDb, 'suppliers'), orderBy('name', 'asc')));
  const items = snap.docs.map((d) => d.data() as Supplier).filter((s) => !s.isDeleted);
  await db.suppliers.bulkPut(items);
  return items;
}

export async function saveSupplier(
  input: {
    name: string;
    mobile: string;
    address: string;
    gstNumber: string;
  },
  existing?: Supplier | null,
): Promise<Supplier> {
  assertOnline();
  const cleanName = input.name.trim();
  const cleanMobile = input.mobile.trim();
  if (!cleanName) throw new Error('Supplier name is required.');
  if (cleanMobile && !/^[6-9]\d{9}$/.test(cleanMobile)) {
    throw new Error('Enter a valid 10-digit mobile number.');
  }
  const cleanGst = input.gstNumber.trim().toUpperCase();
  if (cleanGst && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleanGst)) {
    throw new Error('Enter a valid 15-character GST number or leave it blank.');
  }

  const now = new Date().toISOString();
  const supplier: Supplier = existing
    ? {
        ...existing,
        name: cleanName,
        mobile: cleanMobile,
        address: input.address.trim(),
        gstNumber: cleanGst || null,
        updatedAt: now,
        _version: existing._version + 1,
      }
    : {
        id: crypto.randomUUID(),
        name: cleanName,
        mobile: cleanMobile,
        address: input.address.trim(),
        gstNumber: cleanGst || null,
        openingBalancePaise: 0, // Always starts at zero
        payableBalancePaise: 0,
        totalPurchasesPaise: 0,
        totalPaidPaise: 0,
        lastPurchaseDate: null,
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
        _version: 1,
      };

  await setDoc(doc(firestoreDb!, 'suppliers', supplier.id), supplier);
  await db.suppliers.put(supplier);
  return supplier;
}

export async function listPurchases(): Promise<PurchaseRecord[]> {
  if (!firestoreDb || (typeof navigator !== 'undefined' && !navigator.onLine)) return [];
  const snap = await getDocs(
    query(collection(firestoreDb, 'purchases'), orderBy('createdAt', 'desc')),
  );
  return snap.docs.map((d) => d.data() as PurchaseRecord);
}

export async function listSupplierPayments(): Promise<SupplierPayment[]> {
  if (!firestoreDb || (typeof navigator !== 'undefined' && !navigator.onLine)) return [];
  const snap = await getDocs(
    query(collection(firestoreDb, 'supplierPayments'), orderBy('paidAt', 'desc')),
  );
  return snap.docs.map((d) => d.data() as SupplierPayment);
}

export async function getSupplierDetails(supplierId: string): Promise<{
  supplier: Supplier;
  purchases: PurchaseRecord[];
  payments: SupplierPayment[];
} | null> {
  if (!firestoreDb || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    const local = await db.suppliers.get(supplierId);
    return local ? { supplier: local, purchases: [], payments: [] } : null;
  }

  const [supSnap, purSnap, paySnap] = await Promise.all([
    getDoc(doc(firestoreDb, 'suppliers', supplierId)),
    getDocs(query(collection(firestoreDb, 'purchases'), where('supplierId', '==', supplierId))),
    getDocs(
      query(collection(firestoreDb, 'supplierPayments'), where('supplierId', '==', supplierId)),
    ),
  ]);

  if (!supSnap.exists()) return null;
  const purchases = purSnap.docs
    .map((d) => d.data() as PurchaseRecord)
    .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate));
  const payments = paySnap.docs
    .map((d) => d.data() as SupplierPayment)
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt));

  return {
    supplier: supSnap.data() as Supplier,
    purchases,
    payments,
  };
}

/**
 * Online-only transactional Purchase Finalization:
 * - Prevents duplicate purchase processing
 * - Increases inventory stock & updates weighted average cost
 * - Creates stockMovements records
 * - Updates supplier payable balance
 * - Records immediate supplier payment + Cashbook Out if paidAmountPaise > 0
 */
export async function createPurchase(input: {
  idempotencyKey: string;
  supplierId: string;
  purchaseDate: string;
  invoiceNumber: string;
  items: PurchaseLineItem[];
  paidAmountPaise: number;
  paymentMethod: SupplierPaymentMethod;
  notes: string;
}): Promise<PurchaseRecord> {
  assertOnline();
  if (input.items.length === 0) throw new Error('Add at least one product to the purchase.');
  if (!input.invoiceNumber.trim()) throw new Error('Supplier Invoice / Bill Number is required.');

  const totalAmountPaise = input.items.reduce((s, i) => s + i.lineTotalPaise, 0);
  if (totalAmountPaise <= 0) throw new Error('Total purchase amount must be greater than ₹0.');

  const paidPaise = Math.max(0, Math.min(input.paidAmountPaise, totalAmountPaise));
  const remainingPayablePaise = totalAmountPaise - paidPaise;
  const now = new Date().toISOString();

  // Check duplicate bill number for same supplier
  const existingBills = await getDocs(
    query(
      collection(firestoreDb!, 'purchases'),
      where('supplierId', '==', input.supplierId),
      where('invoiceNumber', '==', input.invoiceNumber.trim().toUpperCase()),
    ),
  );
  if (!existingBills.empty) {
    throw new Error(
      `Bill # ${input.invoiceNumber.trim().toUpperCase()} has already been recorded for this supplier.`,
    );
  }

  return runTransaction(firestoreDb!, async (tx) => {
    const purchaseRef = doc(firestoreDb!, 'purchases', input.idempotencyKey);
    const existingPurSnap = await tx.get(purchaseRef);
    if (existingPurSnap.exists()) {
      return existingPurSnap.data() as PurchaseRecord;
    }

    const supRef = doc(firestoreDb!, 'suppliers', input.supplierId);
    const supSnap = await tx.get(supRef);
    if (!supSnap.exists()) throw new Error('Supplier not found.');
    const supplier = supSnap.data() as Supplier;

    // Read all products first before writes (Firestore transaction requirement)
    const productSnaps = await Promise.all(
      input.items.map((item) => tx.get(doc(firestoreDb!, 'products', item.productId))),
    );

    const purchaseNumber = await allocateSequenceInTransaction(tx, 'purchase');

    // Update each product's stock & weighted average cost + create stockMovement
    input.items.forEach((item, idx) => {
      const pSnap = productSnaps[idx];
      if (!pSnap.exists()) throw new Error(`Product "${item.productName}" not found.`);
      const prod = pSnap.data() as Product;

      const factor = item.conversionFactor && item.conversionFactor > 0 ? item.conversionFactor : 1;
      const baseQty = item.baseQuantity && item.baseQuantity > 0 ? item.baseQuantity : item.quantity * factor;
      const baseRatePaise = Math.round(item.purchaseRatePaise / factor);

      const newAvgCost = calculateWeightedAverageCostPaise(
        prod.currentStock,
        prod.purchasePricePaise,
        baseQty,
        baseRatePaise,
      );

      const nextStock = prod.currentStock + baseQty;
      tx.update(doc(firestoreDb!, 'products', prod.id), {
        currentStock: nextStock,
        purchasePricePaise: newAvgCost,
        lastPurchasePricePaise: baseRatePaise,
        supplierId: supplier.id,
        updatedAt: now,
        _version: prod._version + 1,
      });

      const movId = `sm_pur_${input.idempotencyKey}_${prod.id}`;
      const movement: StockMovement = {
        id: movId,
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        type: 'Purchase',
        quantityDelta: baseQty,
        unitName: item.unitName || prod.unit,
        originalQuantity: item.quantity,
        conversionFactorSnapshot: factor,
        previousStock: prod.currentStock,
        newStock: nextStock,
        unitCostPaise: baseRatePaise,
        totalCostPaise: Math.round(baseQty * baseRatePaise),
        referenceType: 'Purchase',
        referenceId: input.idempotencyKey,
        referenceNumber: purchaseNumber,
        reason: `Purchase ${purchaseNumber} (Bill: ${input.invoiceNumber.trim().toUpperCase()})`,
        createdBy: 'Owner',
        idempotencyKey: movId,
        createdAt: now,
      };
      tx.set(doc(firestoreDb!, 'stockMovements', movId), movement);
    });

    const purchase: PurchaseRecord = {
      id: input.idempotencyKey,
      purchaseNumber,
      supplierId: supplier.id,
      supplierName: supplier.name,
      purchaseDate: input.purchaseDate,
      invoiceNumber: input.invoiceNumber.trim().toUpperCase(),
      items: input.items,
      notes: input.notes.trim(),
      totalAmountPaise,
      paidAmountPaise: paidPaise,
      remainingPayablePaise,
      status: remainingPayablePaise === 0 ? 'Paid' : paidPaise > 0 ? 'Partial' : 'Unpaid',
      createdAt: now,
      updatedAt: now,
    };
    tx.set(purchaseRef, purchase);

    // Update supplier balances
    tx.update(supRef, {
      payableBalancePaise: supplier.payableBalancePaise + remainingPayablePaise,
      totalPurchasesPaise: supplier.totalPurchasesPaise + totalAmountPaise,
      totalPaidPaise: supplier.totalPaidPaise + paidPaise,
      lastPurchaseDate: input.purchaseDate,
      updatedAt: now,
      _version: supplier._version + 1,
    });

    // Record immediate payment if any
    if (paidPaise > 0) {
      const spayId = `spay_init_${input.idempotencyKey}`;
      const spay: SupplierPayment = {
        id: spayId,
        supplierId: supplier.id,
        supplierName: supplier.name,
        purchaseId: purchase.id,
        purchaseNumber,
        amountPaise: paidPaise,
        method: input.paymentMethod,
        paidAt: now,
        notes: `Immediate payment on ${purchaseNumber}`,
        createdAt: now,
      };
      tx.set(doc(firestoreDb!, 'supplierPayments', spayId), spay);
      tx.set(doc(firestoreDb!, 'cashbookEntries', `cb_spay_${spayId}`), {
        id: `cb_spay_${spayId}`,
        sourceType: 'SupplierPayment',
        sourceId: spayId,
        direction: 'Out',
        account: input.paymentMethod === 'Bank Transfer' ? 'Bank' : input.paymentMethod,
        amountPaise: paidPaise,
        entryDate: input.purchaseDate,
        description: `Supplier payment to ${supplier.name} (${purchaseNumber})`,
        createdAt: now,
      });
    }

    return purchase;
  });
}

export async function recordSupplierPayment(input: {
  idempotencyKey: string;
  supplierId: string;
  purchaseId: string | null;
  amountPaise: number;
  method: SupplierPaymentMethod;
  paidAt: string;
  notes: string;
}): Promise<SupplierPayment> {
  assertOnline();
  if (input.amountPaise <= 0) throw new Error('Payment amount must be greater than ₹0.');

  const now = new Date().toISOString();

  return runTransaction(firestoreDb!, async (tx) => {
    const payRef = doc(firestoreDb!, 'supplierPayments', input.idempotencyKey);
    const existingPay = await tx.get(payRef);
    if (existingPay.exists()) {
      return existingPay.data() as SupplierPayment;
    }

    const supRef = doc(firestoreDb!, 'suppliers', input.supplierId);
    const supSnap = await tx.get(supRef);
    if (!supSnap.exists()) throw new Error('Supplier not found.');
    const supplier = supSnap.data() as Supplier;

    let purchaseNumber: string | null = null;
    if (input.purchaseId) {
      const purRef = doc(firestoreDb!, 'purchases', input.purchaseId);
      const purSnap = await tx.get(purRef);
      if (purSnap.exists()) {
        const pur = purSnap.data() as PurchaseRecord;
        purchaseNumber = pur.purchaseNumber;
        const nextPaid = pur.paidAmountPaise + input.amountPaise;
        const nextRemaining = Math.max(0, pur.totalAmountPaise - nextPaid);
        tx.update(purRef, {
          paidAmountPaise: nextPaid,
          remainingPayablePaise: nextRemaining,
          status: nextRemaining === 0 ? 'Paid' : 'Partial',
          updatedAt: now,
        });
      }
    }

    const spay: SupplierPayment = {
      id: input.idempotencyKey,
      supplierId: supplier.id,
      supplierName: supplier.name,
      purchaseId: input.purchaseId,
      purchaseNumber,
      amountPaise: input.amountPaise,
      method: input.method,
      paidAt: input.paidAt,
      notes: input.notes.trim(),
      createdAt: now,
    };

    tx.set(payRef, spay);
    tx.update(supRef, {
      payableBalancePaise: Math.max(0, supplier.payableBalancePaise - input.amountPaise),
      totalPaidPaise: supplier.totalPaidPaise + input.amountPaise,
      updatedAt: now,
      _version: supplier._version + 1,
    });

    tx.set(doc(firestoreDb!, 'cashbookEntries', `cb_spay_${spay.id}`), {
      id: `cb_spay_${spay.id}`,
      sourceType: 'SupplierPayment',
      sourceId: spay.id,
      direction: 'Out',
      account: input.method === 'Bank Transfer' ? 'Bank' : input.method,
      amountPaise: input.amountPaise,
      entryDate: input.paidAt.slice(0, 10),
      description: `Supplier payment to ${supplier.name}${purchaseNumber ? ` (${purchaseNumber})` : ''}`,
      createdAt: now,
    });

    return spay;
  });
}

