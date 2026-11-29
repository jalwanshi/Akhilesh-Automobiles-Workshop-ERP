import { doc, runTransaction, type Transaction } from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';

export type SequenceCounterType = 'jobCard' | 'invoice' | 'receipt' | 'creditNote' | 'purchase';

const PREFIX_MAP: Record<SequenceCounterType, string> = {
  jobCard: 'AA',
  invoice: 'AA-INV',
  receipt: 'AA-RCP',
  creditNote: 'AA-CN',
  purchase: 'AA-PUR',
};

/**
 * Formats a sequential number like AA-2026-0001.
 * Sequence continues across years without resetting.
 */
export function formatSequenceNumber(type: SequenceCounterType, seq: number, year?: number): string {
  const y = year ?? new Date().getFullYear();
  const padded = String(seq).padStart(4, '0');
  return `${PREFIX_MAP[type]}-${y}-${padded}`;
}

/**
 * Reads a sequence counter inside a Firestore transaction without writing yet,
 * so callers can execute all transaction reads before any writes.
 */
export async function prepareSequenceInTransaction(
  tx: Transaction,
  type: SequenceCounterType,
): Promise<{ number: string; commit: () => void }> {
  if (!firestoreDb) {
    throw new Error('Firestore is not configured.');
  }
  const counterRef = doc(firestoreDb, 'counters', type);
  const snap = await tx.get(counterRef);
  const currentLast = snap.exists() ? Number(snap.data().lastNumber ?? 0) : 0;
  const nextNumber = currentLast + 1;

  return {
    number: formatSequenceNumber(type, nextNumber),
    commit: () => {
      tx.set(
        counterRef,
        {
          id: type,
          prefix: PREFIX_MAP[type],
          lastNumber: nextNumber,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
    },
  };
}

/**
 * Concurrency-safe sequential number generator inside an existing Firestore transaction.
 */
export async function allocateSequenceInTransaction(
  tx: Transaction,
  type: SequenceCounterType,
): Promise<string> {
  const prepared = await prepareSequenceInTransaction(tx, type);
  prepared.commit();
  return prepared.number;
}

/**
 * Standalone concurrency-safe sequence allocator using Firestore runTransaction.
 */
export async function allocateNextSequenceNumber(type: SequenceCounterType): Promise<string> {
  if (!firestoreDb) {
    throw new Error('Firestore is not configured.');
  }
  return runTransaction(firestoreDb, async (tx) => allocateSequenceInTransaction(tx, type));
}

