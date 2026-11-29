import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import type { WashingPackage, WorkshopService } from '@/types/service';
import type { ServiceFormValues, WashingPackageFormValues } from '@/schemas/serviceSchema';

const INITIAL_SERVICES_SEED: Array<{
  id: string;
  name: string;
  category: WorkshopService['category'];
  defaultRatePaise: number;
}> = [
  { id: 'svc_default_01', name: 'Bike Repairing', category: 'Repair', defaultRatePaise: 0 },
  { id: 'svc_default_02', name: 'Bike Washing', category: 'Washing', defaultRatePaise: 0 },
  { id: 'svc_default_03', name: 'General Service', category: 'Maintenance', defaultRatePaise: 0 },
  { id: 'svc_default_04', name: 'Engine Oil Change', category: 'Maintenance', defaultRatePaise: 0 },
  { id: 'svc_default_05', name: 'Spare Parts Sales', category: 'Sales', defaultRatePaise: 0 },
  { id: 'svc_default_06', name: 'Water Wash', category: 'Washing', defaultRatePaise: 0 },
  { id: 'svc_default_07', name: 'Chain Cleaning & Lubrication', category: 'Maintenance', defaultRatePaise: 0 },
  { id: 'svc_default_08', name: 'Electrical Work', category: 'Repair', defaultRatePaise: 0 },
  { id: 'svc_default_09', name: 'Tyre & Puncture Repair', category: 'Repair', defaultRatePaise: 0 },
  { id: 'svc_default_10', name: 'Battery Service', category: 'Repair', defaultRatePaise: 0 },
  { id: 'svc_default_11', name: 'Bike Accessories Sales', category: 'Sales', defaultRatePaise: 0 },
  { id: 'svc_default_12', name: 'Pickup & Drop Service', category: 'Other', defaultRatePaise: 0 },
];

function rupeesToPaise(val: string): number {
  return Math.round(Number(val) * 100);
}

export async function ensureInitialServices(): Promise<WorkshopService[]> {
  const existing = await listServices();
  if (existing.length > 0) return existing;

  const now = new Date().toISOString();
  const seeded: WorkshopService[] = INITIAL_SERVICES_SEED.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    defaultRatePaise: item.defaultRatePaise,
    allowManualPrice: true,
    isActive: true,
    isSystemDefault: true,
    isDeleted: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    _version: 1,
  }));

  if (firestoreDb) {
    await Promise.all(
      seeded.map((svc) => setDoc(doc(firestoreDb!, 'services', svc.id), svc)),
    );
  }
  await db.services.bulkPut(seeded);
  return seeded;
}

export async function listServices(): Promise<WorkshopService[]> {
  if (!firestoreDb) {
    return (await db.services.toArray()).filter((s) => !s.isDeleted);
  }
  const snap = await getDocs(query(collection(firestoreDb, 'services'), orderBy('name', 'asc')));
  const items = snap.docs.map((d) => d.data() as WorkshopService).filter((s) => !s.isDeleted);
  await db.services.bulkPut(items);
  return items;
}

export async function saveService(
  values: ServiceFormValues,
  existing?: WorkshopService | null,
): Promise<WorkshopService> {
  const now = new Date().toISOString();
  const service: WorkshopService = existing
    ? {
        ...existing,
        name: values.name.trim(),
        category: values.category,
        defaultRatePaise: rupeesToPaise(values.defaultRateRupees),
        allowManualPrice: values.allowManualPrice,
        isActive: values.isActive,
        updatedAt: now,
        _version: existing._version + 1,
      }
    : {
        id: crypto.randomUUID(),
        name: values.name.trim(),
        category: values.category,
        defaultRatePaise: rupeesToPaise(values.defaultRateRupees),
        allowManualPrice: values.allowManualPrice,
        isActive: values.isActive,
        isSystemDefault: false,
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
        _version: 1,
      };

  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'services', service.id), service);
  }
  await db.services.put(service);
  return service;
}

export async function toggleServiceActive(service: WorkshopService): Promise<void> {
  const now = new Date().toISOString();
  const nextActive = !service.isActive;
  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'services', service.id), {
      isActive: nextActive,
      updatedAt: now,
      _version: service._version + 1,
    });
  }
  await db.services.update(service.id, {
    isActive: nextActive,
    updatedAt: now,
    _version: service._version + 1,
  });
}

async function isCatalogItemUsedInJobCards(itemId: string): Promise<boolean> {
  if (!firestoreDb) return false;
  const jcSnap = await getDocs(collection(firestoreDb, 'jobCards'));
  for (const d of jcSnap.docs) {
    const selected = (d.data().selectedServices ?? []) as Array<{ serviceId?: string }>;
    if (selected.some((s) => s.serviceId === itemId)) {
      return true;
    }
  }
  return false;
}

export async function deleteUnusedService(service: WorkshopService): Promise<void> {
  const used = await isCatalogItemUsedInJobCards(service.id);
  if (used) {
    throw new Error(
      `"${service.name}" has already been used in Job Cards. Deactivate it instead of deleting.`,
    );
  }
  if (firestoreDb) {
    await deleteDoc(doc(firestoreDb, 'services', service.id));
  }
  await db.services.delete(service.id);
}

export async function listWashingPackages(): Promise<WashingPackage[]> {
  if (!firestoreDb) {
    return (await db.washingPackages.toArray()).filter((p) => !p.isDeleted);
  }
  const snap = await getDocs(
    query(collection(firestoreDb, 'washingPackages'), orderBy('name', 'asc')),
  );
  const items = snap.docs.map((d) => d.data() as WashingPackage).filter((p) => !p.isDeleted);
  await db.washingPackages.bulkPut(items);
  return items;
}

export async function saveWashingPackage(
  values: WashingPackageFormValues,
  existing?: WashingPackage | null,
): Promise<WashingPackage> {
  const now = new Date().toISOString();
  const pkg: WashingPackage = existing
    ? {
        ...existing,
        name: values.name.trim(),
        description: values.description.trim(),
        chargePaise: rupeesToPaise(values.chargeRupees),
        isActive: values.isActive,
        updatedAt: now,
        _version: existing._version + 1,
      }
    : {
        id: crypto.randomUUID(),
        name: values.name.trim(),
        description: values.description.trim(),
        chargePaise: rupeesToPaise(values.chargeRupees),
        isActive: values.isActive,
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
        _version: 1,
      };

  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'washingPackages', pkg.id), pkg);
  }
  await db.washingPackages.put(pkg);
  return pkg;
}

export async function toggleWashingPackageActive(pkg: WashingPackage): Promise<void> {
  const now = new Date().toISOString();
  const nextActive = !pkg.isActive;
  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'washingPackages', pkg.id), {
      isActive: nextActive,
      updatedAt: now,
      _version: pkg._version + 1,
    });
  }
  await db.washingPackages.update(pkg.id, {
    isActive: nextActive,
    updatedAt: now,
    _version: pkg._version + 1,
  });
}

export async function deleteUnusedWashingPackage(pkg: WashingPackage): Promise<void> {
  const used = await isCatalogItemUsedInJobCards(pkg.id);
  if (used) {
    throw new Error(
      `"${pkg.name}" has already been used in Job Cards. Deactivate it instead of deleting.`,
    );
  }
  if (firestoreDb) {
    await deleteDoc(doc(firestoreDb, 'washingPackages', pkg.id));
  }
  await db.washingPackages.delete(pkg.id);
}

