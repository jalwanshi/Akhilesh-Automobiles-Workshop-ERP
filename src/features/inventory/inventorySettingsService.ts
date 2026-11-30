import { doc, getDoc, setDoc } from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import type { InventorySettings } from '@/types/inventory';

const META_SETTINGS_KEY = 'inventory_settings';

export const DEFAULT_INVENTORY_SETTINGS: InventorySettings = {
  id: 'inventory',
  allowNegativeStock: true,
  requireAuditApproval: true,
  requireAdjustmentApproval: false,
  defaultMinStockLevel: 5,
  defaultGstRatePercent: 18,
  costingMethod: 'WeightedAverage',
  enableBatchTracking: true,
  updatedAt: new Date().toISOString(),
};

export async function loadInventorySettings(): Promise<InventorySettings> {
  if (firestoreDb) {
    try {
      const snap = await getDoc(doc(firestoreDb, 'settings', 'inventory'));
      if (snap.exists()) {
        const merged = { ...DEFAULT_INVENTORY_SETTINGS, ...(snap.data() as Partial<InventorySettings>) };
        await db.localMeta.put({ key: META_SETTINGS_KEY, value: merged });
        return merged;
      }
    } catch {
      // Fallback to local cache
    }
  }
  const cached = await db.localMeta.get(META_SETTINGS_KEY);
  if (cached?.value) {
    return { ...DEFAULT_INVENTORY_SETTINGS, ...(cached.value as Partial<InventorySettings>) };
  }
  return DEFAULT_INVENTORY_SETTINGS;
}

export async function saveInventorySettings(
  next: Omit<InventorySettings, 'id' | 'updatedAt'>,
): Promise<InventorySettings> {
  const payload: InventorySettings = {
    ...next,
    id: 'inventory',
    updatedAt: new Date().toISOString(),
  };
  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'settings', 'inventory'), payload, { merge: true });
  }
  await db.localMeta.put({ key: META_SETTINGS_KEY, value: payload });
  return payload;
}

