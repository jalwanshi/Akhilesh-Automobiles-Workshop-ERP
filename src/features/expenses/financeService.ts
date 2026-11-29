import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { exportRowsToCsv } from '@/lib/excel';
import type {
  CashbookAccount,
  CashbookEntry,
  DailyClosingRecord,
  ExpensePaymentMode,
  ExpenseRecord,
} from '@/types/finance';
import type { Invoice } from '@/types/billing';
import type { JobCard } from '@/types/jobCard';

function mapModeToAccount(mode: ExpensePaymentMode): CashbookAccount {
  if (mode === 'Cash') return 'Cash';
  if (mode === 'Bank Transfer') return 'Bank';
  return 'UPI';
}

export async function listExpenses(): Promise<ExpenseRecord[]> {
  if (!firestoreDb) return [];
  const snap = await getDocs(
    query(collection(firestoreDb, 'expenses'), orderBy('expenseDate', 'desc')),
  );
  return snap.docs.map((d) => d.data() as ExpenseRecord);
}

export async function createExpense(input: {
  idempotencyKey: string;
  title: string;
  category: string;
  amountPaise: number;
  mode: ExpensePaymentMode;
  expenseDate: string;
  notes: string;
}): Promise<ExpenseRecord> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (!input.title.trim()) throw new Error('Expense title is required.');
  if (input.amountPaise <= 0) throw new Error('Expense amount must be greater than ₹0.');

  const now = new Date().toISOString();
  return runTransaction(firestoreDb, async (tx) => {
    const expRef = doc(firestoreDb!, 'expenses', input.idempotencyKey);
    const existing = await tx.get(expRef);
    if (existing.exists()) return existing.data() as ExpenseRecord;

    const expense: ExpenseRecord = {
      id: input.idempotencyKey,
      title: input.title.trim(),
      category: input.category,
      amountPaise: input.amountPaise,
      mode: input.mode,
      expenseDate: input.expenseDate,
      notes: input.notes.trim(),
      correctionHistory: [],
      createdAt: now,
      updatedAt: now,
    };

    tx.set(expRef, expense);
    tx.set(doc(firestoreDb!, 'cashbookEntries', `cb_exp_${expense.id}`), {
      id: `cb_exp_${expense.id}`,
      sourceType: 'Expense',
      sourceId: expense.id,
      direction: 'Out',
      account: mapModeToAccount(expense.mode),
      amountPaise: expense.amountPaise,
      entryDate: expense.expenseDate.slice(0, 10),
      description: `Expense: ${expense.title} (${expense.category})`,
      createdAt: now,
    } satisfies CashbookEntry);

    return expense;
  });
}

export async function editExpense(
  existing: ExpenseRecord,
  input: {
    title: string;
    category: string;
    amountPaise: number;
    mode: ExpensePaymentMode;
    expenseDate: string;
    notes: string;
    reason: string;
  },
): Promise<ExpenseRecord> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (input.amountPaise <= 0) throw new Error('Expense amount must be greater than ₹0.');
  if (!input.reason.trim()) throw new Error('Correction reason is required when editing.');

  const now = new Date().toISOString();
  const nextHistory = [
    ...existing.correctionHistory,
    {
      editedAt: now,
      previousAmountPaise: existing.amountPaise,
      previousMode: existing.mode,
      reason: input.reason.trim(),
    },
  ];

  const updated: ExpenseRecord = {
    ...existing,
    title: input.title.trim(),
    category: input.category,
    amountPaise: input.amountPaise,
    mode: input.mode,
    expenseDate: input.expenseDate,
    notes: input.notes.trim(),
    correctionHistory: nextHistory,
    updatedAt: now,
  };

  await runTransaction(firestoreDb, async (tx) => {
    tx.set(doc(firestoreDb!, 'expenses', existing.id), updated);
    tx.set(
      doc(firestoreDb!, 'cashbookEntries', `cb_exp_${existing.id}`),
      {
        id: `cb_exp_${existing.id}`,
        sourceType: 'Expense',
        sourceId: existing.id,
        direction: 'Out',
        account: mapModeToAccount(updated.mode),
        amountPaise: updated.amountPaise,
        entryDate: updated.expenseDate.slice(0, 10),
        description: `Expense: ${updated.title} (Edited)`,
        correctionRef: `edited_${now}`,
        createdAt: existing.createdAt,
      } satisfies CashbookEntry,
      { merge: true },
    );
  });

  return updated;
}

export function exportExpensesToCsv(expenses: ExpenseRecord[]): void {
  const rows = expenses.map((e) => ({
    Date: e.expenseDate.slice(0, 10),
    Title: e.title,
    Category: e.category,
    Mode: e.mode,
    AmountINR: (e.amountPaise / 100).toFixed(2),
    Notes: e.notes,
  }));
  exportRowsToCsv(`akhilesh-expenses-${new Date().toISOString().slice(0, 10)}.csv`, rows);
}

export async function listCashbookEntries(): Promise<CashbookEntry[]> {
  if (!firestoreDb) return [];
  const snap = await getDocs(
    query(collection(firestoreDb, 'cashbookEntries'), orderBy('createdAt', 'desc')),
  );
  return snap.docs.map((d) => d.data() as CashbookEntry);
}

export function computeCashbookBalances(entries: CashbookEntry[]): {
  cashPaise: number;
  upiPaise: number;
  bankPaise: number;
} {
  let cashPaise = 0;
  let upiPaise = 0;
  let bankPaise = 0;

  for (const e of entries) {
    const signed = e.direction === 'In' ? e.amountPaise : -e.amountPaise;
    if (e.account === 'Cash') cashPaise += signed;
    else if (e.account === 'UPI') upiPaise += signed;
    else bankPaise += signed;
  }

  return { cashPaise, upiPaise, bankPaise };
}

export async function listDailyClosings(): Promise<DailyClosingRecord[]> {
  if (!firestoreDb) return [];
  const snap = await getDocs(
    query(collection(firestoreDb, 'dailyClosings'), orderBy('date', 'desc')),
  );
  return snap.docs.map((d) => d.data() as DailyClosingRecord);
}

export async function computeDailyClosingPreview(targetDate: string): Promise<{
  preview: DailyClosingRecord;
  alreadyConfirmed: boolean;
  unclosedPreviousDates: string[];
}> {
  if (!firestoreDb) {
    return {
      preview: {
        id: targetDate,
        date: targetDate,
        openingCashPaise: 0,
        cashSalesReceivedPaise: 0,
        upiReceivedPaise: 0,
        bankReceivedPaise: 0,
        expensesPaidPaise: 0,
        refundsPaidPaise: 0,
        supplierPaymentsPaise: 0,
        expectedClosingCashPaise: 0,
        actualCashCountedPaise: 0,
        cashDifferencePaise: 0,
        upiNetPaise: 0,
        bankNetPaise: 0,
        outstandingDuesPaise: 0,
        totalSalesPaise: 0,
        totalProfitPaise: 0,
        confirmedByOwner: false,
        confirmedAt: null,
        notes: '',
      },
      alreadyConfirmed: false,
      unclosedPreviousDates: [],
    };
  }

  const [existingSnap, closings, entries, invSnap, jcSnap] = await Promise.all([
    getDoc(doc(firestoreDb, 'dailyClosings', targetDate)),
    listDailyClosings(),
    listCashbookEntries(),
    getDocs(collection(firestoreDb, 'invoices')),
    getDocs(collection(firestoreDb, 'jobCards')),
  ]);

  // Check if any previous date has cashbook entries but no confirmed closing
  const closedSet = new Set(closings.filter((c) => c.confirmedByOwner).map((c) => c.date));
  const unclosedSet = new Set<string>();
  entries.forEach((e) => {
    if (e.entryDate < targetDate && !closedSet.has(e.entryDate)) {
      unclosedSet.add(e.entryDate);
    }
  });
  const unclosedPreviousDates = Array.from(unclosedSet).sort();

  if (existingSnap.exists() && existingSnap.data().confirmedByOwner) {
    return {
      preview: existingSnap.data() as DailyClosingRecord,
      alreadyConfirmed: true,
      unclosedPreviousDates,
    };
  }

  // Opening cash from latest confirmed closing before targetDate
  const prevClosing = closings.find((c) => c.confirmedByOwner && c.date < targetDate);
  const openingCashPaise = prevClosing ? prevClosing.actualCashCountedPaise : 0;

  const dayEntries = entries.filter((e) => e.entryDate === targetDate);
  let cashSalesReceivedPaise = 0;
  let upiReceivedPaise = 0;
  let bankReceivedPaise = 0;
  let cashOutPaise = 0;
  let upiNetPaise = 0;
  let bankNetPaise = 0;
  let expensesPaidPaise = 0;
  let refundsPaidPaise = 0;
  let supplierPaymentsPaise = 0;

  for (const e of dayEntries) {
    const signed = e.direction === 'In' ? e.amountPaise : -e.amountPaise;
    if (e.account === 'UPI') upiNetPaise += signed;
    if (e.account === 'Bank') bankNetPaise += signed;

    if (e.sourceType === 'CustomerPayment' && e.direction === 'In') {
      if (e.account === 'Cash') cashSalesReceivedPaise += e.amountPaise;
      else if (e.account === 'UPI') upiReceivedPaise += e.amountPaise;
      else bankReceivedPaise += e.amountPaise;
    }

    if (e.direction === 'Out') {
      if (e.account === 'Cash') cashOutPaise += e.amountPaise;
      if (e.sourceType === 'Expense') expensesPaidPaise += e.amountPaise;
      if (e.sourceType === 'Refund') refundsPaidPaise += e.amountPaise;
      if (e.sourceType === 'SupplierPayment') supplierPaymentsPaise += e.amountPaise;
    }
  }

  const expectedClosingCashPaise = openingCashPaise + cashSalesReceivedPaise - cashOutPaise;

  let totalSalesPaise = 0;
  let outstandingDuesPaise = 0;
  const dayInvoicedJobIds = new Set<string>();
  invSnap.forEach((d) => {
    const inv = d.data() as Invoice;
    if (!inv.isFinalized) return;
    if (inv.outstandingPaise > 0) outstandingDuesPaise += inv.outstandingPaise;
    if (inv.createdAt.slice(0, 10) === targetDate) {
      totalSalesPaise += inv.grandTotalPaise;
      if (inv.jobCardId) dayInvoicedJobIds.add(inv.jobCardId);
    }
  });

  let dayCogsPaise = 0;
  jcSnap.forEach((d) => {
    const jc = d.data() as JobCard;
    if (dayInvoicedJobIds.has(jc.id)) {
      dayCogsPaise += jc.partsUsed.reduce(
        (sum, p) => sum + p.quantity * p.unitCostPaise,
        0,
      );
    }
  });

  const totalProfitPaise = totalSalesPaise - dayCogsPaise - expensesPaidPaise;

  return {
    preview: {
      id: targetDate,
      date: targetDate,
      openingCashPaise,
      cashSalesReceivedPaise,
      upiReceivedPaise,
      bankReceivedPaise,
      expensesPaidPaise,
      refundsPaidPaise,
      supplierPaymentsPaise,
      expectedClosingCashPaise,
      actualCashCountedPaise: expectedClosingCashPaise,
      cashDifferencePaise: 0,
      upiNetPaise,
      bankNetPaise,
      outstandingDuesPaise,
      totalSalesPaise,
      totalProfitPaise,
      confirmedByOwner: false,
      confirmedAt: null,
      notes: '',
    },
    alreadyConfirmed: false,
    unclosedPreviousDates,
  };
}

export async function confirmDailyClosing(
  record: DailyClosingRecord,
  actualCashCountedPaise: number,
  notes: string,
): Promise<DailyClosingRecord> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');

  const now = new Date().toISOString();
  return runTransaction(firestoreDb, async (tx) => {
    const ref = doc(firestoreDb!, 'dailyClosings', record.date);
    const snap = await tx.get(ref);
    if (snap.exists() && snap.data().confirmedByOwner) {
      throw new Error(`Daily closing for ${record.date} is already confirmed and locked.`);
    }

    const finalized: DailyClosingRecord = {
      ...record,
      actualCashCountedPaise,
      cashDifferencePaise: actualCashCountedPaise - record.expectedClosingCashPaise,
      confirmedByOwner: true,
      confirmedAt: now,
      notes: notes.trim(),
    };

    tx.set(ref, finalized);
    return finalized;
  });
}

