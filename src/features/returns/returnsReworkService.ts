import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  runTransaction,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { allocateSequenceInTransaction } from '@/services/numberingService';
import type { Product, StockMovement } from '@/types/inventory';
import type { JobCard, JobCardLabourEntry, JobCardPartItem } from '@/types/jobCard';

export interface PartsReturnRecord {
  id: string;
  referenceType: 'JobCard' | 'Purchase';
  referenceId: string;
  referenceNumber: string;
  productId: string;
  productName: string;
  quantity: number;
  returnReason: string;
  returnDate: string;
  stockCondition: 'Reusable' | 'Damaged';
  approvedForRestock: boolean;
  refundAmountPaise: number;
  notes: string;
  createdAt: string;
}

export async function listPartsReturns(): Promise<PartsReturnRecord[]> {
  if (!firestoreDb) return [];
  const snap = await getDocs(
    query(collection(firestoreDb, 'partsReturns'), orderBy('createdAt', 'desc')),
  );
  return snap.docs.map((d) => d.data() as PartsReturnRecord);
}

export async function createReworkJobCard(input: {
  originalJobCard: JobCard;
  description: string;
  labourEntries: JobCardLabourEntry[];
  partsUsed: JobCardPartItem[];
  notes: string;
}): Promise<JobCard> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (!input.description.trim()) throw new Error('Rework description is required.');

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const labourTotal = input.labourEntries.reduce((s, l) => s + l.amountPaise, 0);
  const partsTotal = input.partsUsed.reduce((s, p) => s + p.totalPaise, 0);
  const totalAmountPaise = labourTotal + partsTotal;

  const created = await runTransaction(firestoreDb, async (tx) => {
    const jcNumber = await allocateSequenceInTransaction(tx, 'jobCard');
    const jc: JobCard = {
      id,
      jobCardNumber: jcNumber,
      customerId: input.originalJobCard.customerId,
      customerName: input.originalJobCard.customerName,
      customerMobile: input.originalJobCard.customerMobile,
      bikeId: input.originalJobCard.bikeId,
      bikeRegNumber: input.originalJobCard.bikeRegNumber,
      bikeModelLabel: input.originalJobCard.bikeModelLabel,
      reworkOfJobCardId: input.originalJobCard.id,
      status: 'Received',
      receivingCondition: {
        fuelLevel: input.originalJobCard.receivingCondition.fuelLevel,
        existingDamage: input.originalJobCard.receivingCondition.existingDamage,
        complaintAndWorkDescription: `[REWORK of ${input.originalJobCard.jobCardNumber}] ${input.description.trim()}`,
        accessories: '',
        keyReceived: true,
        notes: input.notes.trim(),
      },
      selectedServices: [],
      labourEntries: input.labourEntries,
      partsUsed: input.partsUsed,
      discountPaise: 0,
      totalAmountPaise,
      expectedDeliveryDate: null,
      deliveredAt: null,
      deliveredBy: null,
      invoiceId: null,
      statusTimeline: [
        {
          status: 'Received',
          timestamp: now,
          note: `Rework Job Card created from ${input.originalJobCard.jobCardNumber}`,
        },
      ],
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    };

    tx.set(doc(firestoreDb!, 'jobCards', id), jc);
    return jc;
  });

  await db.jobCards.put(created);
  return created;
}

/**
 * Records a spare part return with idempotency.
 * Updates sellable inventory ONLY if stockCondition === 'Reusable' && approvedForRestock === true.
 * Damaged stock is logged separately without inflating sellable stock.
 */
export async function recordPartsReturn(input: {
  idempotencyKey: string;
  referenceType: 'JobCard' | 'Purchase';
  referenceId: string;
  referenceNumber: string;
  productId: string;
  quantity: number;
  returnReason: string;
  returnDate: string;
  stockCondition: 'Reusable' | 'Damaged';
  approvedForRestock: boolean;
  refundAmountPaise: number;
  notes: string;
}): Promise<PartsReturnRecord> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (input.quantity <= 0) throw new Error('Return quantity must be greater than 0.');
  if (!input.returnReason.trim()) throw new Error('Return reason is required.');

  const now = new Date().toISOString();

  return runTransaction(firestoreDb, async (tx) => {
    const retRef = doc(firestoreDb!, 'partsReturns', input.idempotencyKey);
    const existingSnap = await tx.get(retRef);
    if (existingSnap.exists()) return existingSnap.data() as PartsReturnRecord;

    const prodRef = doc(firestoreDb!, 'products', input.productId);
    const prodSnap = await tx.get(prodRef);
    if (!prodSnap.exists()) throw new Error('Product not found.');
    const prod = prodSnap.data() as Product;

    const shouldRestock = input.stockCondition === 'Reusable' && input.approvedForRestock;

    if (shouldRestock) {
      tx.update(prodRef, {
        currentStock: prod.currentStock + input.quantity,
        updatedAt: now,
        _version: prod._version + 1,
      });
    }

    const movId = `sm_ret_${input.idempotencyKey}`;
    const movement: StockMovement = {
      id: movId,
      productId: prod.id,
      productName: prod.name,
      type: shouldRestock ? 'CustomerReturn' : 'DamagedExpired',
      quantityDelta: shouldRestock ? input.quantity : 0,
      unitCostPaise: prod.purchasePricePaise,
      referenceId: input.referenceId,
      reason: `Part Return (${input.stockCondition}${shouldRestock ? ' - Restocked' : ' - Not Restocked'}): ${input.returnReason.trim()}`,
      createdAt: now,
    };
    tx.set(doc(firestoreDb!, 'stockMovements', movId), movement);

    const record: PartsReturnRecord = {
      id: input.idempotencyKey,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      referenceNumber: input.referenceNumber,
      productId: prod.id,
      productName: prod.name,
      quantity: input.quantity,
      returnReason: input.returnReason.trim(),
      returnDate: input.returnDate,
      stockCondition: input.stockCondition,
      approvedForRestock: shouldRestock,
      refundAmountPaise: input.refundAmountPaise,
      notes: input.notes.trim(),
      createdAt: now,
    };

    tx.set(retRef, record);
    return record;
  });
}

