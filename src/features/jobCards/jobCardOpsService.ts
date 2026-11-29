import {
  doc,
  getDoc,
  runTransaction,
  updateDoc,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { BUSINESS_INFO } from '@/constants/business';
import { prepareSequenceInTransaction } from '@/services/numberingService';
import type { JobCard, JobCardStatus } from '@/types/jobCard';

export interface DeliveryPayload {
  paymentMode: 'Cash' | 'UPI' | 'Google Pay' | 'PhonePe' | 'Paytm' | 'Bank Transfer' | 'Udhar';
  amountPaidPaise: number;
  dueDate: string | null;
  note: string;
}

export interface CancelPayload {
  reason: string;
  stockReviewed: boolean;
  paymentsReviewed: boolean;
}

export async function updateJobCardStatus(
  jobCard: JobCard,
  nextStatus: JobCardStatus,
  note = '',
): Promise<JobCard> {
  if (nextStatus === 'Delivered') {
    throw new Error('Use the Delivery workflow to mark a Job Card as Delivered.');
  }
  if (nextStatus === 'Cancelled') {
    throw new Error('Use the Cancellation review workflow to cancel a Job Card.');
  }

  const now = new Date().toISOString();
  const nextTimeline = [
    ...jobCard.statusTimeline,
    {
      status: nextStatus,
      timestamp: now,
      note: note.trim() || `Status updated to ${nextStatus}`,
    },
  ];

  const updated: JobCard = {
    ...jobCard,
    status: nextStatus,
    statusTimeline: nextTimeline,
    updatedAt: now,
    _version: jobCard._version + 1,
  };

  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'jobCards', jobCard.id), {
      status: nextStatus,
      statusTimeline: nextTimeline,
      updatedAt: now,
      _version: updated._version,
    });
  }
  await db.jobCards.put(updated);
  return updated;
}

/**
 * Completes delivery: generates finalized invoice if missing, records payment (credit allowed),
 * sets delivery timestamp & owner name, and transitions status to Delivered.
 */
export async function deliverJobCard(
  jobCard: JobCard,
  payload: DeliveryPayload,
): Promise<{ jobCard: JobCard; invoiceNumber: string }> {
  const now = new Date().toISOString();
  const paidPaise = Math.max(0, Math.min(payload.amountPaidPaise, jobCard.totalAmountPaise));
  const outstandingPaise = Math.max(0, jobCard.totalAmountPaise - paidPaise);
  const paymentStatus =
    outstandingPaise === 0 ? 'Paid' : paidPaise > 0 ? 'Partial' : 'Unpaid';

  const invoiceId = jobCard.invoiceId ?? crypto.randomUUID();
  let invoiceNumber = `INV-${jobCard.jobCardNumber}`;

  if (firestoreDb) {
    const result = await runTransaction(firestoreDb, async (tx) => {
      // 1. Execute ALL Firestore reads before ANY writes
      const jcRef = doc(firestoreDb!, 'jobCards', jobCard.id);
      const jcSnap = await tx.get(jcRef);
      if (!jcSnap.exists()) throw new Error('Job Card not found.');

      const invSnap = jobCard.invoiceId
        ? await tx.get(doc(firestoreDb!, 'invoices', jobCard.invoiceId))
        : null;
      const bikeSnap = jobCard.bikeId
        ? await tx.get(doc(firestoreDb!, 'bikes', jobCard.bikeId))
        : null;
      const custSnap = jobCard.customerId
        ? await tx.get(doc(firestoreDb!, 'customers', jobCard.customerId))
        : null;

      const invoiceSeq = !invSnap?.exists()
        ? await prepareSequenceInTransaction(tx, 'invoice')
        : null;

      const needPayment = paidPaise > 0 && payload.paymentMode !== 'Udhar';
      const receiptSeq = needPayment
        ? await prepareSequenceInTransaction(tx, 'receipt')
        : null;

      const invNum = invSnap?.exists()
        ? String(invSnap.data().invoiceNumber)
        : invoiceSeq!.number;

      // 2. Execute ALL Firestore writes after reads complete
      invoiceSeq?.commit();
      receiptSeq?.commit();

      const lineItems = [
        ...jobCard.selectedServices.map((s) => ({
          type: 'service',
          name: s.name,
          qty: 1,
          ratePaise: s.ratePaise,
          gstRatePercent: 0,
          gstAmountPaise: 0,
          totalPaise: s.ratePaise,
        })),
        ...jobCard.labourEntries.map((l) => ({
          type: 'labour',
          name: l.description || 'Labour',
          qty: 1,
          ratePaise: l.amountPaise,
          gstRatePercent: 0,
          gstAmountPaise: 0,
          totalPaise: l.amountPaise,
        })),
        ...jobCard.partsUsed.map((p) => ({
          type: 'part',
          name: p.name,
          qty: p.quantity,
          ratePaise: p.sellingRatePaise,
          gstRatePercent: 0,
          gstAmountPaise: 0,
          totalPaise: p.totalPaise,
        })),
      ];

      const subtotalPaise = lineItems.reduce((s, x) => s + x.totalPaise, 0);

      const bikeData = bikeSnap?.exists()
        ? (bikeSnap.data() as { currentOdometerKm?: number; color?: string })
        : null;
      const custData = custSnap?.exists() ? (custSnap.data() as { address?: string }) : null;

      tx.set(
        doc(firestoreDb!, 'invoices', invoiceId),
        {
          id: invoiceId,
          invoiceNumber: invNum,
          jobCardId: jobCard.id,
          jobCardNumber: jobCard.jobCardNumber,
          customerId: jobCard.customerId,
          customerName: jobCard.customerName,
          customerMobile: jobCard.customerMobile,
          customerAddress: custData?.address ?? '',
          bikeId: jobCard.bikeId,
          bikeRegNumber: jobCard.bikeRegNumber,
          bikeModelLabel: jobCard.bikeModelLabel,
          bikeColor: bikeData?.color ?? '',
          odometerKm: bikeData?.currentOdometerKm ?? null,
          fuelLevel: jobCard.receivingCondition?.fuelLevel ?? '',
          complaintSummary: jobCard.receivingCondition?.complaintAndWorkDescription ?? '',
          existingDamage: jobCard.receivingCondition?.existingDamage ?? '',
          accessories: jobCard.receivingCondition?.accessories ?? '',
          deliveredAt: now,
          deliveredBy: BUSINESS_INFO.owner,
          isGst: false,
          gstin: null,
          lineItems,
          subtotalPaise,
          discountPaise: jobCard.discountPaise ?? 0,
          taxTotalPaise: 0,
          grandTotalPaise: jobCard.totalAmountPaise,
          paidAmountPaise: paidPaise,
          outstandingPaise,
          paymentStatus,
          dueDate: payload.dueDate ?? null,
          isFinalized: true,
          finalizedAt: now,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true },
      );

      if (receiptSeq) {
        const paymentId = crypto.randomUUID();
        const rcpNum = receiptSeq.number;
        tx.set(doc(firestoreDb!, 'payments', paymentId), {
          id: paymentId,
          receiptNumber: rcpNum,
          invoiceId,
          customerId: jobCard.customerId,
          amountPaise: paidPaise,
          method: payload.paymentMode,
          paymentType: outstandingPaise === 0 ? 'Full' : 'Partial',
          paidAt: now,
          notes: payload.note || `Delivery payment for ${jobCard.jobCardNumber}`,
          correctionHistory: [],
          createdAt: now,
          updatedAt: now,
        });

        const account =
          payload.paymentMode === 'Cash'
            ? 'Cash'
            : payload.paymentMode === 'Bank Transfer'
              ? 'Bank'
              : 'UPI';
        tx.set(doc(firestoreDb!, 'cashbookEntries', `cb_pay_${paymentId}`), {
          id: `cb_pay_${paymentId}`,
          sourceType: 'CustomerPayment',
          sourceId: paymentId,
          direction: 'In',
          account,
          amountPaise: paidPaise,
          entryDate: now.slice(0, 10),
          description: `Payment ${rcpNum} (${jobCard.jobCardNumber})`,
          createdAt: now,
        });
      }

      const nextTimeline = [
        ...jobCard.statusTimeline,
        {
          status: 'Delivered' as JobCardStatus,
          timestamp: now,
          note:
            outstandingPaise > 0
              ? `Delivered by ${BUSINESS_INFO.owner} with credit due (${invNum})`
              : `Delivered by ${BUSINESS_INFO.owner} (${invNum})`,
        },
      ];

      tx.update(jcRef, {
        status: 'Delivered',
        invoiceId,
        deliveredAt: now,
        deliveredBy: BUSINESS_INFO.owner,
        statusTimeline: nextTimeline,
        updatedAt: now,
        _version: jobCard._version + 1,
      });

      return { invNum, nextTimeline };
    });

    invoiceNumber = result.invNum;
    const updated: JobCard = {
      ...jobCard,
      status: 'Delivered',
      invoiceId,
      deliveredAt: now,
      deliveredBy: BUSINESS_INFO.owner,
      statusTimeline: result.nextTimeline,
      updatedAt: now,
      _version: jobCard._version + 1,
    };
    await db.jobCards.put(updated);
    return { jobCard: updated, invoiceNumber };
  }

  const nextTimeline = [
    ...jobCard.statusTimeline,
    {
      status: 'Delivered' as JobCardStatus,
      timestamp: now,
      note: `Delivered locally by ${BUSINESS_INFO.owner}`,
    },
  ];
  const updated: JobCard = {
    ...jobCard,
    status: 'Delivered',
    invoiceId,
    deliveredAt: now,
    deliveredBy: BUSINESS_INFO.owner,
    statusTimeline: nextTimeline,
    updatedAt: now,
    _version: jobCard._version + 1,
  };
  await db.jobCards.put(updated);
  return { jobCard: updated, invoiceNumber };
}

/**
 * Cancels a Job Card after owner manually confirms stock & payment reviews.
 * Never silently restores stock or deletes payment entries.
 */
export async function cancelJobCard(
  jobCard: JobCard,
  payload: CancelPayload,
): Promise<JobCard> {
  if (!payload.stockReviewed || !payload.paymentsReviewed) {
    throw new Error('Owner must manually confirm both stock and payment reviews before cancelling.');
  }
  if (!payload.reason.trim()) {
    throw new Error('Cancellation reason is required.');
  }

  const now = new Date().toISOString();
  const nextTimeline = [
    ...jobCard.statusTimeline,
    {
      status: 'Cancelled' as JobCardStatus,
      timestamp: now,
      note: `Cancelled: ${payload.reason.trim()} (Stock & payments manually reviewed)`,
    },
  ];

  const updated: JobCard = {
    ...jobCard,
    status: 'Cancelled',
    statusTimeline: nextTimeline,
    updatedAt: now,
    _version: jobCard._version + 1,
  };

  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'jobCards', jobCard.id), {
      status: 'Cancelled',
      statusTimeline: nextTimeline,
      updatedAt: now,
      _version: updated._version,
    });
  }
  await db.jobCards.put(updated);
  return updated;
}

export async function getInvoiceSummaryForJobCard(invoiceId: string | null): Promise<{
  invoiceNumber: string;
  paymentStatus: string;
  outstandingPaise: number;
  isFinalized: boolean;
} | null> {
  if (!invoiceId || !firestoreDb) return null;
  const snap = await getDoc(doc(firestoreDb, 'invoices', invoiceId));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    invoiceNumber: String(d.invoiceNumber ?? ''),
    paymentStatus: String(d.paymentStatus ?? 'Unpaid'),
    outstandingPaise: Number(d.outstandingPaise ?? 0),
    isFinalized: Boolean(d.isFinalized),
  };
}

/**
 * Soft-deletes a Job Card (moves to Recycle Bin).
 * Preserves linked invoices, payments, and stock movement audit history.
 */
export async function softDeleteJobCard(jobCard: JobCard): Promise<void> {
  const now = new Date().toISOString();
  const nextVersion = jobCard._version + 1;
  const updated: JobCard = {
    ...jobCard,
    isDeleted: true,
    deletedAt: now,
    updatedAt: now,
    _version: nextVersion,
  };

  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'jobCards', jobCard.id), {
      isDeleted: true,
      deletedAt: now,
      updatedAt: now,
      _version: nextVersion,
    });
  }
  await db.jobCards.put(updated);
}
