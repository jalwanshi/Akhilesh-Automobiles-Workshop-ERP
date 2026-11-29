import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  where,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { allocateSequenceInTransaction } from '@/services/numberingService';
import type { Invoice } from '@/types/billing';
import type { Customer } from '@/types/customer';
import type {
  CustomerDueSummary,
  InvoiceDueSummary,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
  RefundRecord,
} from '@/types/payment';

function mapMethodToCashbookAccount(method: PaymentMethod): 'Cash' | 'UPI' | 'Bank' {
  if (method === 'Cash') return 'Cash';
  if (method === 'Bank Transfer') return 'Bank';
  return 'UPI';
}

export async function listPayments(): Promise<PaymentRecord[]> {
  if (!firestoreDb) return [];
  const snap = await getDocs(query(collection(firestoreDb, 'payments'), orderBy('paidAt', 'desc')));
  return snap.docs.map((d) => d.data() as PaymentRecord);
}

export async function listRefunds(): Promise<RefundRecord[]> {
  if (!firestoreDb) return [];
  const snap = await getDocs(query(collection(firestoreDb, 'refunds'), orderBy('refundedAt', 'desc')));
  return snap.docs.map((d) => d.data() as RefundRecord);
}

export async function recordPayment(input: {
  invoiceId: string | null;
  invoiceNumber?: string | null;
  customerId: string;
  customerName: string;
  customerMobile: string;
  amountPaise: number;
  method: PaymentMethod;
  paymentType: PaymentType;
  notes?: string;
}): Promise<PaymentRecord> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (input.amountPaise <= 0) throw new Error('Payment amount must be greater than ₹0.');

  const now = new Date().toISOString();
  const paymentId = crypto.randomUUID();

  return runTransaction(firestoreDb, async (tx) => {
    const rcpNumber = await allocateSequenceInTransaction(tx, 'receipt');

    let invData: Invoice | null = null;
    if (input.invoiceId) {
      const invSnap = await tx.get(doc(firestoreDb!, 'invoices', input.invoiceId));
      if (!invSnap.exists()) throw new Error('Linked invoice not found.');
      invData = invSnap.data() as Invoice;
    }

    const payment: PaymentRecord = {
      id: paymentId,
      receiptNumber: rcpNumber,
      invoiceId: input.invoiceId,
      invoiceNumber: input.invoiceNumber ?? invData?.invoiceNumber ?? null,
      customerId: input.customerId,
      customerName: input.customerName,
      customerMobile: input.customerMobile,
      amountPaise: input.amountPaise,
      method: input.method,
      paymentType: input.paymentType,
      paidAt: now,
      notes: input.notes?.trim() || null,
      correctionHistory: [],
      createdAt: now,
      updatedAt: now,
    };

    tx.set(doc(firestoreDb!, 'payments', paymentId), payment);

    if (input.method !== 'Udhar') {
      tx.set(doc(firestoreDb!, 'cashbookEntries', `cb_pay_${paymentId}`), {
        id: `cb_pay_${paymentId}`,
        sourceType: 'CustomerPayment',
        sourceId: paymentId,
        direction: 'In',
        account: mapMethodToCashbookAccount(input.method),
        amountPaise: input.amountPaise,
        entryDate: now.slice(0, 10),
        description: `Payment ${rcpNumber} from ${input.customerName}`,
        createdAt: now,
      });
    }

    if (invData && input.invoiceId) {
      const nextPaid = invData.paidAmountPaise + input.amountPaise;
      const nextOutstanding = Math.max(0, invData.grandTotalPaise - nextPaid);
      const nextStatus =
        nextOutstanding === 0 ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Unpaid';
      tx.update(doc(firestoreDb!, 'invoices', input.invoiceId), {
        paidAmountPaise: nextPaid,
        outstandingPaise: nextOutstanding,
        paymentStatus: nextStatus,
        updatedAt: now,
      });
    } else if (input.paymentType === 'DueCollection') {
      const custRef = doc(firestoreDb!, 'customers', input.customerId);
      const custSnap = await tx.get(custRef);
      if (custSnap.exists()) {
        const cust = custSnap.data() as Customer;
        tx.update(custRef, {
          openingDuePaise: Math.max(0, cust.openingDuePaise - input.amountPaise),
          outstandingPaise: Math.max(0, cust.outstandingPaise - input.amountPaise),
          updatedAt: now,
        });
      }
    }

    return payment;
  });
}

export async function editPayment(
  existing: PaymentRecord,
  newAmountPaise: number,
  newMethod: PaymentMethod,
  reason: string,
): Promise<PaymentRecord> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (newAmountPaise <= 0) throw new Error('Amount must be greater than ₹0.');
  if (!reason.trim()) throw new Error('Correction reason is required.');

  const now = new Date().toISOString();
  const diffPaise = newAmountPaise - existing.amountPaise;

  const updatedHistory = [
    ...existing.correctionHistory,
    {
      editedAt: now,
      previousAmountPaise: existing.amountPaise,
      previousMethod: existing.method,
      reason: reason.trim(),
    },
  ];

  return runTransaction(firestoreDb, async (tx) => {
    const payRef = doc(firestoreDb!, 'payments', existing.id);
    const updated: PaymentRecord = {
      ...existing,
      amountPaise: newAmountPaise,
      method: newMethod,
      correctionHistory: updatedHistory,
      updatedAt: now,
    };
    tx.update(payRef, {
      amountPaise: newAmountPaise,
      method: newMethod,
      correctionHistory: updatedHistory,
      updatedAt: now,
    });

    if (newMethod !== 'Udhar') {
      tx.set(
        doc(firestoreDb!, 'cashbookEntries', `cb_pay_${existing.id}`),
        {
          id: `cb_pay_${existing.id}`,
          sourceType: 'CustomerPayment',
          sourceId: existing.id,
          direction: 'In',
          account: mapMethodToCashbookAccount(newMethod),
          amountPaise: newAmountPaise,
          entryDate: existing.paidAt.slice(0, 10),
          description: `Payment ${existing.receiptNumber} (Edited)`,
          createdAt: existing.createdAt,
        },
        { merge: true },
      );
    }

    if (existing.invoiceId) {
      const invRef = doc(firestoreDb!, 'invoices', existing.invoiceId);
      const invSnap = await tx.get(invRef);
      if (invSnap.exists()) {
        const inv = invSnap.data() as Invoice;
        const nextPaid = Math.max(0, inv.paidAmountPaise + diffPaise);
        const nextOutstanding = Math.max(0, inv.grandTotalPaise - nextPaid);
        const nextStatus =
          nextOutstanding === 0 ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Unpaid';
        tx.update(invRef, {
          paidAmountPaise: nextPaid,
          outstandingPaise: nextOutstanding,
          paymentStatus: nextStatus,
          updatedAt: now,
        });
      }
    }

    return updated;
  });
}

export async function issueRefund(input: {
  payment: PaymentRecord;
  refundType: 'Full' | 'Partial';
  amountPaise: number;
  method: 'Cash' | 'UPI' | 'Bank Transfer';
  reason: string;
}): Promise<RefundRecord> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (input.amountPaise <= 0 || input.amountPaise > input.payment.amountPaise) {
    throw new Error('Refund amount must be between ₹0.01 and the original payment amount.');
  }
  if (!input.reason.trim()) throw new Error('Refund reason is required.');

  const now = new Date().toISOString();
  const refundId = crypto.randomUUID();

  // Check cumulative refunds for this payment to prevent over-refunding across multiple partial refunds
  const existingRefundsSnap = await getDocs(
    query(collection(firestoreDb, 'refunds'), where('paymentId', '==', input.payment.id)),
  );
  const alreadyRefundedPaise = existingRefundsSnap.docs.reduce(
    (sum, d) => sum + Number(d.data().amountPaise ?? 0),
    0,
  );
  const remainingEligiblePaise = Math.max(0, input.payment.amountPaise - alreadyRefundedPaise);
  if (input.amountPaise > remainingEligiblePaise) {
    throw new Error(
      `Over-refund prevented: Only ₹${(remainingEligiblePaise / 100).toFixed(2)} remains eligible for refund on this payment.`,
    );
  }

  return runTransaction(firestoreDb, async (tx) => {
    const refund: RefundRecord = {
      id: refundId,
      paymentId: input.payment.id,
      invoiceId: input.payment.invoiceId,
      customerId: input.payment.customerId,
      customerName: input.payment.customerName,
      refundType: input.refundType,
      amountPaise: input.amountPaise,
      method: input.method,
      reason: input.reason.trim(),
      refundedAt: now,
    };

    tx.set(doc(firestoreDb!, 'refunds', refundId), refund);

    tx.set(doc(firestoreDb!, 'cashbookEntries', `cb_ref_${refundId}`), {
      id: `cb_ref_${refundId}`,
      sourceType: 'Refund',
      sourceId: refundId,
      direction: 'Out',
      account: input.method === 'Bank Transfer' ? 'Bank' : input.method,
      amountPaise: input.amountPaise,
      entryDate: now.slice(0, 10),
      description: `Refund for ${input.payment.receiptNumber}: ${input.reason.trim()}`,
      createdAt: now,
    });

    if (input.payment.invoiceId) {
      const invRef = doc(firestoreDb!, 'invoices', input.payment.invoiceId);
      const invSnap = await tx.get(invRef);
      if (invSnap.exists()) {
        const inv = invSnap.data() as Invoice;
        const nextPaid = Math.max(0, inv.paidAmountPaise - input.amountPaise);
        const nextOutstanding = Math.max(0, inv.grandTotalPaise - nextPaid);
        const nextStatus =
          nextOutstanding === 0 ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Unpaid';
        tx.update(invRef, {
          paidAmountPaise: nextPaid,
          outstandingPaise: nextOutstanding,
          paymentStatus: nextStatus,
          updatedAt: now,
        });
      }
    }

    return refund;
  });
}

function calcOverdueDays(dueDate: string | null): number {
  if (!dueDate) return 0;
  const due = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  const diffMs = today.getTime() - due.getTime();
  return diffMs > 0 ? Math.floor(diffMs / (1000 * 60 * 60 * 24)) : 0;
}

export async function getOutstandingReports(): Promise<{
  invoiceDues: InvoiceDueSummary[];
  customerDues: CustomerDueSummary[];
  overdueCount: number;
}> {
  if (!firestoreDb) {
    return { invoiceDues: [], customerDues: [], overdueCount: 0 };
  }

  const [invSnap, custSnap] = await Promise.all([
    getDocs(query(collection(firestoreDb, 'invoices'), where('isFinalized', '==', true))),
    getDocs(collection(firestoreDb, 'customers')),
  ]);

  const customerMap = new Map<string, Customer>();
  custSnap.forEach((d) => {
    const c = d.data() as Customer;
    if (!c.isDeleted) customerMap.set(c.id, c);
  });

  const invoiceDues: InvoiceDueSummary[] = [];
  const custInvoiceDueMap = new Map<string, { sum: number; maxOverdue: number }>();

  invSnap.forEach((d) => {
    const inv = d.data() as Invoice;
    if (inv.outstandingPaise <= 0) return;
    const cust = customerMap.get(inv.customerId);
    const overdueDays = calcOverdueDays(inv.dueDate);

    invoiceDues.push({
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customerId: inv.customerId,
      customerName: inv.customerName ?? cust?.name ?? 'Customer',
      customerMobile: inv.customerMobile ?? cust?.mobile ?? '',
      grandTotalPaise: inv.grandTotalPaise,
      paidAmountPaise: inv.paidAmountPaise,
      outstandingPaise: inv.outstandingPaise,
      dueDate: inv.dueDate,
      overdueDays,
    });

    const cur = custInvoiceDueMap.get(inv.customerId) ?? { sum: 0, maxOverdue: 0 };
    cur.sum += inv.outstandingPaise;
    cur.maxOverdue = Math.max(cur.maxOverdue, overdueDays);
    custInvoiceDueMap.set(inv.customerId, cur);
  });

  const customerDues: CustomerDueSummary[] = [];
  customerMap.forEach((c) => {
    const invInfo = custInvoiceDueMap.get(c.id) ?? { sum: 0, maxOverdue: 0 };
    const totalDuePaise = c.openingDuePaise + invInfo.sum;
    if (totalDuePaise > 0) {
      customerDues.push({
        customerId: c.id,
        customerName: c.name,
        customerMobile: c.mobile,
        openingDuePaise: c.openingDuePaise,
        invoiceDuePaise: invInfo.sum,
        totalDuePaise,
        maxOverdueDays: invInfo.maxOverdue,
      });
    }
  });

  invoiceDues.sort((a, b) => b.overdueDays - a.overdueDays || b.outstandingPaise - a.outstandingPaise);
  customerDues.sort((a, b) => b.totalDuePaise - a.totalDuePaise);

  const overdueCount = invoiceDues.filter((i) => i.overdueDays > 0).length;
  return { invoiceDues, customerDues, overdueCount };
}

