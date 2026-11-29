import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db, type SyncConflictRecord, type SyncOutboxItem } from '@/lib/dexie';
import { allocateSequenceInTransaction } from '@/services/numberingService';
import type { JobCard } from '@/types/jobCard';

const DEVICE_ID_KEY = 'aa_device_id';
const LAST_SYNC_KEY = 'aa_last_successful_sync';

export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `dev_${crypto.randomUUID().slice(0, 8)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export async function enqueueOfflineOperation(input: {
  entityType: SyncOutboxItem['entityType'];
  documentId: string;
  action: SyncOutboxItem['action'];
  payload: Record<string, unknown>;
  baseVersion?: number;
}): Promise<SyncOutboxItem> {
  const op: SyncOutboxItem = {
    operationId: crypto.randomUUID(),
    entityType: input.entityType,
    documentId: input.documentId,
    action: input.action,
    payload: input.payload,
    baseVersion: input.baseVersion ?? 1,
    deviceId: getDeviceId(),
    createdAt: new Date().toISOString(),
    retryCount: 0,
    status: 'pending',
    errorMessage: null,
  };
  await db.syncOutbox.put(op);
  return op;
}

export async function getLastSyncTimestamp(): Promise<string | null> {
  const rec = await db.localMeta.get(LAST_SYNC_KEY);
  return typeof rec?.value === 'string' ? rec.value : null;
}

/**
 * Processes pending/failed outbox items idempotently.
 * - Never overwrites conflicting financial or version-mismatched records (saves to syncConflicts).
 * - Checks 1-active-Job-Card-per-bike uniqueness on cloud sync.
 * - Removes queued item ONLY after confirmed cloud write.
 */
export async function runSyncCycle(): Promise<{
  syncedCount: number;
  conflictCount: number;
  failedCount: number;
}> {
  if (!firestoreDb || !navigator.onLine) {
    return { syncedCount: 0, conflictCount: 0, failedCount: 0 };
  }

  const queue = await db.syncOutbox
    .filter((item) => item.status === 'pending' || item.status === 'failed')
    .sortBy('createdAt');

  let syncedCount = 0;
  let conflictCount = 0;
  let failedCount = 0;

  for (const op of queue) {
    await db.syncOutbox.update(op.operationId, { status: 'syncing' });

    try {
      const targetRef = doc(firestoreDb, op.entityType, op.documentId);
      const serverSnap = await getDoc(targetRef);

      if (op.action === 'create') {
        if (op.entityType === 'jobCards') {
          const bikeId = String(op.payload.bikeId ?? '');
          const existingActiveSnap = await getDocs(
            query(collection(firestoreDb, 'jobCards'), where('bikeId', '==', bikeId)),
          );
          const conflictingActive = existingActiveSnap.docs
            .map((d) => d.data() as JobCard)
            .find(
              (jc) =>
                !jc.isDeleted &&
                jc.id !== op.documentId &&
                ['Received', 'Pending', 'In Progress', 'Washing', 'Ready'].includes(jc.status),
            );

          if (conflictingActive) {
            // Preserve both and flag conflict for owner review
            const conflict: SyncConflictRecord = {
              id: crypto.randomUUID(),
              collection: 'jobCards',
              documentId: op.documentId,
              localData: op.payload,
              serverData: conflictingActive as unknown as Record<string, unknown>,
              deviceId: op.deviceId,
              detectedAt: new Date().toISOString(),
              resolved: false,
              resolution: null,
              conflictReason: `Bike already has active Job Card ${conflictingActive.jobCardNumber} on cloud.`,
            };
            await db.syncConflicts.put(conflict);
            await db.syncOutbox.update(op.operationId, {
              status: 'conflict',
              errorMessage: conflict.conflictReason ?? 'Duplicate active Job Card',
            });
            conflictCount += 1;
            continue;
          }

          await runTransaction(firestoreDb, async (tx) => {
            const snap = await tx.get(targetRef);
            if (snap.exists()) return; // Idempotent skip
            const officialNumber = await allocateSequenceInTransaction(tx, 'jobCard');
            tx.set(targetRef, { ...op.payload, jobCardNumber: officialNumber });
          });
        } else {
          // Idempotent create with stable UUID
          if (!serverSnap.exists()) {
            await setDoc(targetRef, op.payload);
          }
        }
      } else {
        // Update / statusChange — check version to prevent silent LWW overwrite
        if (serverSnap.exists()) {
          const serverData = serverSnap.data() as Record<string, unknown>;
          const serverVersion = Number(serverData._version ?? 1);
          if (serverVersion !== op.baseVersion) {
            const conflict: SyncConflictRecord = {
              id: crypto.randomUUID(),
              collection: op.entityType,
              documentId: op.documentId,
              localData: op.payload,
              serverData,
              deviceId: op.deviceId,
              detectedAt: new Date().toISOString(),
              resolved: false,
              resolution: null,
              conflictReason: `Version mismatch (Local base v${op.baseVersion} vs Cloud v${serverVersion}).`,
            };
            await db.syncConflicts.put(conflict);
            await db.syncOutbox.update(op.operationId, {
              status: 'conflict',
              errorMessage: conflict.conflictReason ?? 'Version conflict',
            });
            conflictCount += 1;
            continue;
          }
        }
        await setDoc(targetRef, op.payload, { merge: true });
      }

      // Confirmed cloud acknowledgement — remove from outbox
      await db.syncOutbox.delete(op.operationId);
      syncedCount += 1;
    } catch (err: unknown) {
      await db.syncOutbox.update(op.operationId, {
        status: 'failed',
        retryCount: op.retryCount + 1,
        errorMessage: err instanceof Error ? err.message : 'Sync failed',
      });
      failedCount += 1;
    }
  }

  if (failedCount === 0 && conflictCount === 0) {
    await db.localMeta.put({ key: LAST_SYNC_KEY, value: new Date().toISOString() });
  }

  return { syncedCount, conflictCount, failedCount };
}

export async function resolveConflict(
  conflict: SyncConflictRecord,
  choice: 'keepServer' | 'keepLocal',
): Promise<void> {
  if (!firestoreDb) throw new Error('Must be online to resolve cloud conflicts.');

  if (choice === 'keepLocal') {
    const serverVersion = Number(conflict.serverData._version ?? 1);
    const mergedPayload = {
      ...conflict.localData,
      _version: serverVersion + 1,
      updatedAt: new Date().toISOString(),
    };
    await setDoc(doc(firestoreDb, conflict.collection, conflict.documentId), mergedPayload, {
      merge: true,
    });
  }

  await db.syncConflicts.update(conflict.id, {
    resolved: true,
    resolution: choice,
  });

  // Remove associated outbox item if any
  const relatedOps = await db.syncOutbox
    .where('documentId')
    .equals(conflict.documentId)
    .toArray();
  await Promise.all(relatedOps.map((o) => db.syncOutbox.delete(o.operationId)));
}

export async function safeClearLocalCache(): Promise<void> {
  const pendingCount = await db.syncOutbox.count();
  const conflictCount = await db.syncConflicts.filter((c) => !c.resolved).count();

  if (pendingCount > 0 || conflictCount > 0) {
    throw new Error(
      `Cannot clear local data: ${pendingCount} pending operation(s) and ${conflictCount} unresolved conflict(s) exist. Sync to cloud first.`,
    );
  }

  await Promise.all([
    db.customers.clear(),
    db.bikes.clear(),
    db.jobCards.clear(),
    db.invoices.clear(),
    db.payments.clear(),
    db.expenses.clear(),
    db.products.clear(),
    db.stockMovements.clear(),
    db.suppliers.clear(),
  ]);
}

