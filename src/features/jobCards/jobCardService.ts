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
import { deductPartsForJobCardIdempotent } from '@/features/inventory/inventoryService';
import type {
  JobCard,
  JobCardLabourEntry,
  JobCardPartItem,
  JobCardServiceItem,
  JobCardStatus,
  ReceivingCondition,
} from '@/types/jobCard';
import type { Product } from '@/types/inventory';

export const ACTIVE_JOB_STATUSES: JobCardStatus[] = [
  'Received',
  'Pending',
  'In Progress',
  'Washing',
  'Ready',
];

export interface JobCardDraftInput {
  customerId: string;
  customerName: string;
  customerMobile: string;
  bikeId: string;
  bikeRegNumber: string;
  bikeModelLabel: string;
  reworkOfJobCardId?: string | null;
  receivingCondition: ReceivingCondition;
  selectedServices: JobCardServiceItem[];
  labourEntries: JobCardLabourEntry[];
  partsUsed: JobCardPartItem[];
  discountPaise: number;
  expectedDeliveryDate: string | null;
}

export function calculateJobCardTotalPaise(
  services: JobCardServiceItem[],
  labour: JobCardLabourEntry[],
  parts: JobCardPartItem[],
  discountPaise: number,
): number {
  const servicesTotal = services.reduce((sum, s) => sum + s.ratePaise, 0);
  const labourTotal = labour.reduce((sum, l) => sum + l.amountPaise, 0);
  const partsTotal = parts.reduce((sum, p) => sum + p.totalPaise, 0);
  return Math.max(0, servicesTotal + labourTotal + partsTotal - discountPaise);
}

export async function getActiveJobCardForBike(bikeId: string): Promise<JobCard | null> {
  if (firestoreDb) {
    const snap = await getDocs(
      query(collection(firestoreDb, 'jobCards'), where('bikeId', '==', bikeId)),
    );
    for (const d of snap.docs) {
      const jc = d.data() as JobCard;
      if (!jc.isDeleted && ACTIVE_JOB_STATUSES.includes(jc.status)) {
        return jc;
      }
    }
    return null;
  }

  const localList = await db.jobCards.where('bikeId').equals(bikeId).toArray();
  return localList.find((jc) => !jc.isDeleted && ACTIVE_JOB_STATUSES.includes(jc.status)) ?? null;
}

export async function createJobCard(input: JobCardDraftInput): Promise<JobCard> {
  const existingActive = await getActiveJobCardForBike(input.bikeId);
  if (existingActive) {
    throw new Error(
      `Bike ${input.bikeRegNumber} already has an active Job Card (${existingActive.jobCardNumber} — ${existingActive.status}).`,
    );
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const totalAmountPaise = calculateJobCardTotalPaise(
    input.selectedServices,
    input.labourEntries,
    input.partsUsed,
    input.discountPaise,
  );

  let jobCardNumber: string;
  if (firestoreDb) {
    jobCardNumber = await runTransaction(firestoreDb, async (tx) => {
      const allocated = await allocateSequenceInTransaction(tx, 'jobCard');
      const jobCard: JobCard = {
        id,
        jobCardNumber: allocated,
        customerId: input.customerId,
        customerName: input.customerName,
        customerMobile: input.customerMobile,
        bikeId: input.bikeId,
        bikeRegNumber: input.bikeRegNumber,
        bikeModelLabel: input.bikeModelLabel,
        reworkOfJobCardId: input.reworkOfJobCardId ?? null,
        status: 'Received',
        receivingCondition: input.receivingCondition,
        selectedServices: input.selectedServices,
        labourEntries: input.labourEntries,
        partsUsed: input.partsUsed,
        discountPaise: input.discountPaise,
        totalAmountPaise,
        expectedDeliveryDate: input.expectedDeliveryDate,
        deliveredAt: null,
        deliveredBy: null,
        invoiceId: null,
        statusTimeline: [
          {
            status: 'Received',
            timestamp: now,
            note: 'Job Card created',
          },
        ],
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
        _version: 1,
      };
      tx.set(doc(firestoreDb!, 'jobCards', id), jobCard);
      return allocated;
    });
  } else {
    // Offline fallback identifier; official AA-YYYY-NNNN assigned upon cloud sync
    jobCardNumber = `OFFLINE-JC-${id.slice(0, 6).toUpperCase()}`;
  }

  const saved: JobCard = {
    id,
    jobCardNumber,
    customerId: input.customerId,
    customerName: input.customerName,
    customerMobile: input.customerMobile,
    bikeId: input.bikeId,
    bikeRegNumber: input.bikeRegNumber,
    bikeModelLabel: input.bikeModelLabel,
    reworkOfJobCardId: input.reworkOfJobCardId ?? null,
    status: 'Received',
    receivingCondition: input.receivingCondition,
    selectedServices: input.selectedServices,
    labourEntries: input.labourEntries,
    partsUsed: input.partsUsed,
    discountPaise: input.discountPaise,
    totalAmountPaise,
    expectedDeliveryDate: input.expectedDeliveryDate,
    deliveredAt: null,
    deliveredBy: null,
    invoiceId: null,
    statusTimeline: [{ status: 'Received', timestamp: now, note: 'Job Card created' }],
    isDeleted: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    _version: 1,
  };

  await db.jobCards.put(saved);
  await deductPartsForJobCardIdempotent(saved.id, saved.partsUsed);
  return saved;
}

export async function updateJobCard(
  existing: JobCard,
  input: JobCardDraftInput,
): Promise<JobCard> {
  if (firestoreDb && existing.invoiceId) {
    const invSnap = await getDoc(doc(firestoreDb, 'invoices', existing.invoiceId));
    if (invSnap.exists() && invSnap.data().isFinalized) {
      throw new Error(
        'This Job Card has a finalized invoice. Financial edits are locked; issue a Credit Note for adjustments.',
      );
    }
  }

  const totalAmountPaise = calculateJobCardTotalPaise(
    input.selectedServices,
    input.labourEntries,
    input.partsUsed,
    input.discountPaise,
  );

  const updated: JobCard = {
    ...existing,
    receivingCondition: input.receivingCondition,
    selectedServices: input.selectedServices,
    labourEntries: input.labourEntries,
    partsUsed: input.partsUsed,
    discountPaise: input.discountPaise,
    totalAmountPaise,
    expectedDeliveryDate: input.expectedDeliveryDate,
    updatedAt: new Date().toISOString(),
    _version: existing._version + 1,
  };

  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'jobCards', updated.id), updated);
  }
  await db.jobCards.put(updated);
  await deductPartsForJobCardIdempotent(updated.id, updated.partsUsed);
  return updated;
}

export async function getJobCardById(id: string): Promise<JobCard | null> {
  if (firestoreDb) {
    const snap = await getDoc(doc(firestoreDb, 'jobCards', id));
    if (snap.exists()) {
      const jc = snap.data() as JobCard;
      await db.jobCards.put(jc);
      return jc;
    }
  }
  return (await db.jobCards.get(id)) ?? null;
}

export async function listJobCards(): Promise<JobCard[]> {
  if (!firestoreDb) {
    return (await db.jobCards.toArray()).filter((j) => !j.isDeleted);
  }
  const snap = await getDocs(query(collection(firestoreDb, 'jobCards'), orderBy('createdAt', 'desc')));
  const list = snap.docs.map((d) => d.data() as JobCard).filter((j) => !j.isDeleted);
  await db.jobCards.bulkPut(list);
  return list;
}

export async function listProductsForParts(): Promise<Product[]> {
  if (!firestoreDb) {
    return (await db.products.toArray()).filter((p) => !p.isDeleted);
  }
  const snap = await getDocs(query(collection(firestoreDb, 'products'), orderBy('name', 'asc')));
  const list = snap.docs.map((d) => d.data() as Product).filter((p) => !p.isDeleted);
  await db.products.bulkPut(list);
  return list;
}

