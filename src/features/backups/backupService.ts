import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { AUTHORIZED_OWNER_EMAIL } from '@/constants/business';
import { emitErpNotification } from '@/features/notifications/notificationService';

export const BACKUP_COLLECTIONS = [
  'settings',
  'counters',
  'customers',
  'bikes',
  'services',
  'washingPackages',
  'jobCards',
  'invoices',
  'creditNotes',
  'payments',
  'refunds',
  'products',
  'stockMovements',
  'suppliers',
  'purchases',
  'supplierPayments',
  'expenses',
  'cashbookEntries',
  'dailyClosings',
  'partsReturns',
] as const;

export type BackupCollectionName = (typeof BACKUP_COLLECTIONS)[number];

const IMMUTABLE_FINANCIAL_COLLECTIONS = new Set<string>([
  'invoices',
  'creditNotes',
  'payments',
  'refunds',
  'cashbookEntries',
  'stockMovements',
  'supplierPayments',
]);

export interface BackupPayload {
  backupId: string;
  app: 'akhilesh-automobiles-erp';
  appVersion: string;
  schemaVersion: '1.0';
  businessId: string;
  ownerEmail: string;
  createdAt: string;
  recordCounts: Record<string, number>;
  checksum: string;
  collections: Record<BackupCollectionName, Array<Record<string, unknown>>>;
}

export interface BackupStatusMeta {
  lastSuccessAt: string | null;
  lastDestination: 'Google Drive' | 'Local JSON' | null;
  lastSizeBytes: number;
  lastTotalRecords: number;
  lastFailedAt: string | null;
  lastError: string | null;
}

const BACKUP_META_KEY = 'aa_backup_status_meta';

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function sanitizeDocument(
  colName: BackupCollectionName,
  docData: Record<string, unknown>,
): Record<string, unknown> {
  if (colName !== 'settings') return docData;
  const copy = { ...docData };
  // Never export PIN hashes, salts, or credentials
  delete copy.pinHash;
  delete copy.pinSalt;
  return copy;
}

export async function getBackupStatusMeta(): Promise<BackupStatusMeta> {
  const rec = await db.localMeta.get(BACKUP_META_KEY);
  return (
    (rec?.value as BackupStatusMeta | undefined) ?? {
      lastSuccessAt: null,
      lastDestination: null,
      lastSizeBytes: 0,
      lastTotalRecords: 0,
      lastFailedAt: null,
      lastError: null,
    }
  );
}

export async function recordBackupSuccess(
  destination: 'Google Drive' | 'Local JSON',
  sizeBytes: number,
  totalRecords: number,
): Promise<void> {
  const prev = await getBackupStatusMeta();
  const now = new Date().toISOString();
  await db.localMeta.put({
    key: BACKUP_META_KEY,
    value: {
      ...prev,
      lastSuccessAt: now,
      lastDestination: destination,
      lastSizeBytes: sizeBytes,
      lastTotalRecords: totalRecords,
    } satisfies BackupStatusMeta,
  });

  await emitErpNotification({
    id: `backup_ok_${now.slice(0, 13)}`,
    type: 'BackupCompleted',
    title: 'Backup Completed',
    message: `${destination} backup succeeded (${totalRecords} records, ${Math.round(sizeBytes / 1024)} KB).`,
    relatedRoute: '/backups',
    priority: 'low',
  });
}

export async function recordBackupFailure(errorMessage: string): Promise<void> {
  const prev = await getBackupStatusMeta();
  const now = new Date().toISOString();
  await db.localMeta.put({
    key: BACKUP_META_KEY,
    value: {
      ...prev,
      lastFailedAt: now,
      lastError: errorMessage,
    } satisfies BackupStatusMeta,
  });

  await emitErpNotification({
    id: `backup_fail_${now.slice(0, 16)}`,
    type: 'BackupFailed',
    title: 'Backup Failed',
    message: errorMessage,
    relatedRoute: '/backups',
    priority: 'high',
    sendBrowserPush: true,
  });
}

export async function createFullBackupPayload(): Promise<{
  payload: BackupPayload;
  jsonString: string;
  totalRecords: number;
}> {
  if (!firestoreDb) {
    throw new Error('Firestore is not configured.');
  }

  const collections = {} as Record<BackupCollectionName, Array<Record<string, unknown>>>;
  const recordCounts: Record<string, number> = {};
  let totalRecords = 0;

  const snaps = await Promise.all(
    BACKUP_COLLECTIONS.map((colName) => getDocs(collection(firestoreDb!, colName))),
  );

  BACKUP_COLLECTIONS.forEach((colName, idx) => {
    const docs = snaps[idx].docs.map((d) =>
      sanitizeDocument(colName, { id: d.id, ...d.data() }),
    );
    collections[colName] = docs;
    recordCounts[colName] = docs.length;
    totalRecords += docs.length;
  });

  const checksum = await sha256Hex(JSON.stringify(collections));
  const payload: BackupPayload = {
    backupId: crypto.randomUUID(),
    app: 'akhilesh-automobiles-erp',
    appVersion: '1.0.0',
    schemaVersion: '1.0',
    businessId: 'akhilesh-automobiles',
    ownerEmail: AUTHORIZED_OWNER_EMAIL,
    createdAt: new Date().toISOString(),
    recordCounts,
    checksum,
    collections,
  };

  return {
    payload,
    jsonString: JSON.stringify(payload, null, 2),
    totalRecords,
  };
}

export function triggerJsonDownload(filename: string, jsonString: string): void {
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function validateBackupJson(rawText: string): Promise<BackupPayload> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Corrupt backup file: Invalid JSON syntax.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup structure.');
  }

  const p = parsed as Partial<BackupPayload>;
  if (p.app !== 'akhilesh-automobiles-erp') {
    throw new Error('Incompatible backup: File does not belong to Akhilesh Automobiles ERP.');
  }
  if (p.schemaVersion !== '1.0') {
    throw new Error(`Unsupported backup schema version: ${String(p.schemaVersion ?? 'unknown')}`);
  }
  if (!p.collections || typeof p.collections !== 'object') {
    throw new Error('Corrupt backup file: Missing collections payload.');
  }

  const computedChecksum = await sha256Hex(JSON.stringify(p.collections));
  if (p.checksum && computedChecksum !== p.checksum) {
    throw new Error('Backup integrity check failed: SHA-256 checksum mismatch.');
  }

  return p as BackupPayload;
}

export async function executeRestore(
  backup: BackupPayload,
  mode: 'replace' | 'merge',
): Promise<{ writtenCount: number; skippedImmutableCount: number }> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');

  // 1. Mandatory pre-restore safety backup download
  const safety = await createFullBackupPayload();
  triggerJsonDownload(
    `aa-pre-restore-safety-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`,
    safety.jsonString,
  );

  let writtenCount = 0;
  let skippedImmutableCount = 0;

  // Build existing ID sets for merge mode immutable protection
  const existingIdsByCol = new Map<string, Set<string>>();
  if (mode === 'merge') {
    for (const colName of BACKUP_COLLECTIONS) {
      if (IMMUTABLE_FINANCIAL_COLLECTIONS.has(colName)) {
        const snap = await getDocs(collection(firestoreDb, colName));
        existingIdsByCol.set(colName, new Set(snap.docs.map((d) => d.id)));
      }
    }
  }

  // Write in chunked batches (max 400 ops per Firestore writeBatch)
  let batch = writeBatch(firestoreDb);
  let opCount = 0;

  const commitIfNeeded = async (force = false) => {
    if (opCount >= 400 || (force && opCount > 0)) {
      await batch.commit();
      batch = writeBatch(firestoreDb!);
      opCount = 0;
    }
  };

  for (const colName of BACKUP_COLLECTIONS) {
    const records = backup.collections[colName] ?? [];
    for (const rec of records) {
      const docId = String(rec.id ?? '');
      if (!docId) continue;

      if (mode === 'merge' && IMMUTABLE_FINANCIAL_COLLECTIONS.has(colName)) {
        const existingSet = existingIdsByCol.get(colName);
        if (existingSet?.has(docId)) {
          skippedImmutableCount += 1;
          continue;
        }
      }

      batch.set(doc(firestoreDb, colName, docId), rec, { merge: mode === 'merge' });
      opCount += 1;
      writtenCount += 1;
      await commitIfNeeded(false);
    }
  }

  await commitIfNeeded(true);
  return { writtenCount, skippedImmutableCount };
}

