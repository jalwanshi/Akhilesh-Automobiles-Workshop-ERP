import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  setDoc,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import type {
  InventoryBatch,
  Product,
  StockAuditItem,
  StockAuditSession,
  StockMovement,
} from '@/types/inventory';

export async function listInventoryBatches(): Promise<InventoryBatch[]> {
  if (!firestoreDb) {
    return db.inventoryBatches.orderBy('createdAt').reverse().toArray();
  }
  try {
    const snap = await getDocs(
      query(collection(firestoreDb, 'inventoryBatches'), orderBy('createdAt', 'desc')),
    );
    const list = snap.docs.map((d) => d.data() as InventoryBatch);
    await db.inventoryBatches.bulkPut(list);
    return list;
  } catch {
    return db.inventoryBatches.orderBy('createdAt').reverse().toArray();
  }
}

export async function saveInventoryBatch(
  input: Omit<InventoryBatch, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<InventoryBatch> {
  const now = new Date().toISOString();
  const batch: InventoryBatch = {
    ...input,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };
  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'inventoryBatches', batch.id), batch);
  }
  await db.inventoryBatches.put(batch);
  return batch;
}

export function classifyBatchExpiry(
  expiryDate: string | null,
  nearDays = 30,
): 'Expired' | 'NearExpiry' | 'Valid' | 'NoExpiry' {
  if (!expiryDate) return 'NoExpiry';
  const exp = new Date(expiryDate).getTime();
  if (Number.isNaN(exp)) return 'NoExpiry';
  const now = Date.now();
  if (exp < now) return 'Expired';
  if (exp - now <= nearDays * 86400000) return 'NearExpiry';
  return 'Valid';
}

export async function listStockAudits(): Promise<StockAuditSession[]> {
  if (!firestoreDb) {
    return db.stockAudits.orderBy('createdAt').reverse().toArray();
  }
  try {
    const snap = await getDocs(
      query(collection(firestoreDb, 'stockAudits'), orderBy('createdAt', 'desc')),
    );
    const list = snap.docs.map((d) => d.data() as StockAuditSession);
    await db.stockAudits.bulkPut(list);
    return list;
  } catch {
    return db.stockAudits.orderBy('createdAt').reverse().toArray();
  }
}

export async function createStockAuditSession(input: {
  title: string;
  scopeType: StockAuditSession['scopeType'];
  categoryFilter: string;
  items: StockAuditItem[];
  requiresApproval: boolean;
  notes: string;
}): Promise<StockAuditSession> {
  const now = new Date().toISOString();
  const session: StockAuditSession = {
    id: crypto.randomUUID(),
    auditNumber: `AUD-${now.slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`,
    title: input.title.trim() || 'Physical Stock Audit',
    status: input.requiresApproval ? 'PendingApproval' : 'Draft',
    scopeType: input.scopeType,
    categoryFilter: input.categoryFilter,
    items: input.items,
    requiresApproval: input.requiresApproval,
    createdBy: 'Akhilesh Nishad',
    approvedBy: null,
    approvedAt: null,
    notes: input.notes.trim(),
    createdAt: now,
    updatedAt: now,
  };
  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'stockAudits', session.id), session);
  }
  await db.stockAudits.put(session);
  return session;
}

export async function approveAndPostStockAudit(
  session: StockAuditSession,
): Promise<StockAuditSession> {
  if (session.status === 'Approved') {
    throw new Error('This stock audit has already been posted.');
  }
  const now = new Date().toISOString();
  const changedItems = session.items.filter((i) => i.difference !== 0);

  if (firestoreDb) {
    await runTransaction(firestoreDb, async (tx) => {
      const auditRef = doc(firestoreDb!, 'stockAudits', session.id);
      const auditSnap = await tx.get(auditRef);
      if (auditSnap.exists() && (auditSnap.data() as StockAuditSession).status === 'Approved') {
        throw new Error('Audit already posted.');
      }

      const prodSnaps = await Promise.all(
        changedItems.map((it) => tx.get(doc(firestoreDb!, 'products', it.productId))),
      );

      changedItems.forEach((it, idx) => {
        const pSnap = prodSnaps[idx];
        if (!pSnap.exists()) return;
        const prod = pSnap.data() as Product;
        const prevStock = prod.currentStock;
        const nextStock = prevStock + it.difference;

        tx.update(doc(firestoreDb!, 'products', prod.id), {
          currentStock: nextStock,
          updatedAt: now,
          _version: prod._version + 1,
        });

        const movId = `sm_aud_${session.id}_${prod.id}`;
        const mov: StockMovement = {
          id: movId,
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          type: 'StockAuditAdjustment',
          quantityDelta: it.difference,
          unitName: prod.unit,
          originalQuantity: Math.abs(it.difference),
          conversionFactorSnapshot: 1,
          previousStock: prevStock,
          newStock: nextStock,
          unitCostPaise: prod.purchasePricePaise,
          totalCostPaise: Math.abs(it.difference) * prod.purchasePricePaise,
          referenceType: 'Audit',
          referenceId: session.id,
          referenceNumber: session.auditNumber,
          reason: it.reason || `Stock Audit ${session.auditNumber}`,
          createdBy: 'Akhilesh Nishad',
          idempotencyKey: movId,
          createdAt: now,
        };
        tx.set(doc(firestoreDb!, 'stockMovements', movId), mov);
      });

      tx.set(
        auditRef,
        {
          ...session,
          status: 'Approved',
          approvedBy: 'Akhilesh Nishad',
          approvedAt: now,
          updatedAt: now,
        },
        { merge: true },
      );
    });
  }

  for (const it of changedItems) {
    const localProd = await db.products.get(it.productId);
    if (localProd) {
      const nextStock = localProd.currentStock + it.difference;
      await db.products.put({
        ...localProd,
        currentStock: nextStock,
        updatedAt: now,
        _version: localProd._version + 1,
      });
      await db.stockMovements.put({
        id: `sm_aud_${session.id}_${localProd.id}`,
        productId: localProd.id,
        productName: localProd.name,
        sku: localProd.sku,
        type: 'StockAuditAdjustment',
        quantityDelta: it.difference,
        unitName: localProd.unit,
        originalQuantity: Math.abs(it.difference),
        conversionFactorSnapshot: 1,
        previousStock: localProd.currentStock,
        newStock: nextStock,
        unitCostPaise: localProd.purchasePricePaise,
        totalCostPaise: Math.abs(it.difference) * localProd.purchasePricePaise,
        referenceType: 'Audit',
        referenceId: session.id,
        referenceNumber: session.auditNumber,
        reason: it.reason || `Stock Audit ${session.auditNumber}`,
        createdBy: 'Akhilesh Nishad',
        createdAt: now,
      });
    }
  }

  const updated: StockAuditSession = {
    ...session,
    status: 'Approved',
    approvedBy: 'Akhilesh Nishad',
    approvedAt: now,
    updatedAt: now,
  };
  await db.stockAudits.put(updated);
  return updated;
}

