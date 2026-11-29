import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { PRODUCT_CATEGORIES, type InventoryCategory, type Product } from '@/types/inventory';

export function normalizeCategoryName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export async function ensureInitialCategories(): Promise<InventoryCategory[]> {
  const local = await db.categories.toArray();
  let items: InventoryCategory[] = local;

  if (firestoreDb) {
    try {
      const snap = await getDocs(
        query(collection(firestoreDb, 'categories'), orderBy('name', 'asc')),
      );
      items = snap.docs.map((d) => d.data() as InventoryCategory);
    } catch {
      // Offline fallback to Dexie
    }
  }

  if (items.length === 0) {
    const now = new Date().toISOString();
    const seeded: InventoryCategory[] = PRODUCT_CATEGORIES.map((name, idx) => ({
      id: `cat_seed_${idx + 1}`,
      name,
      normalizedName: normalizeCategoryName(name),
      description: 'Default workshop spare parts category',
      icon: 'Package',
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    }));

    if (firestoreDb) {
      const batch = writeBatch(firestoreDb);
      seeded.forEach((cat) => batch.set(doc(firestoreDb!, 'categories', cat.id), cat));
      await batch.commit();
    }
    await db.categories.bulkPut(seeded);
    return seeded;
  }

  await db.categories.bulkPut(items);
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export async function listCategories(includeArchived = false): Promise<InventoryCategory[]> {
  const all = await ensureInitialCategories();
  return includeArchived ? all : all.filter((c) => !c.isArchived);
}

export async function createCategory(input: {
  name: string;
  description?: string;
  icon?: string;
}): Promise<InventoryCategory> {
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    throw new Error('Category name must be at least 2 characters.');
  }

  const normalized = normalizeCategoryName(cleanName);
  const existing = await ensureInitialCategories();
  const duplicate = existing.find((c) => c.normalizedName === normalized);
  if (duplicate) {
    throw new Error(`Category "${duplicate.name}" already exists.`);
  }

  const now = new Date().toISOString();
  const category: InventoryCategory = {
    id: crypto.randomUUID(),
    name: cleanName,
    normalizedName: normalized,
    description: input.description?.trim() ?? '',
    icon: input.icon?.trim() || 'Package',
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  };

  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'categories', category.id), category);
  }
  await db.categories.put(category);
  return category;
}

export async function updateCategory(
  existing: InventoryCategory,
  input: { name: string; description?: string; icon?: string },
  products: Product[],
): Promise<InventoryCategory> {
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    throw new Error('Category name must be at least 2 characters.');
  }

  const normalized = normalizeCategoryName(cleanName);
  const all = await ensureInitialCategories();
  const duplicate = all.find((c) => c.normalizedName === normalized && c.id !== existing.id);
  if (duplicate) {
    throw new Error(`Another category named "${duplicate.name}" already exists.`);
  }

  const now = new Date().toISOString();
  const updated: InventoryCategory = {
    ...existing,
    name: cleanName,
    normalizedName: normalized,
    description: input.description?.trim() ?? '',
    icon: input.icon?.trim() || existing.icon || 'Package',
    updatedAt: now,
  };

  if (firestoreDb) {
    const batch = writeBatch(firestoreDb);
    batch.set(doc(firestoreDb, 'categories', updated.id), updated);

    // Keep product category references consistent if category was renamed
    if (existing.name !== cleanName) {
      products
        .filter((p) => p.category === existing.name)
        .forEach((p) => {
          batch.update(doc(firestoreDb!, 'products', p.id), {
            category: cleanName,
            updatedAt: now,
          });
        });
    }
    await batch.commit();
  }

  await db.categories.put(updated);
  if (existing.name !== cleanName) {
    const affected = products.filter((p) => p.category === existing.name);
    for (const p of affected) {
      await db.products.update(p.id, { category: cleanName, updatedAt: now });
    }
  }
  return updated;
}

export async function archiveCategory(categoryId: string): Promise<void> {
  const now = new Date().toISOString();
  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'categories', categoryId), {
      isArchived: true,
      updatedAt: now,
    });
  }
  await db.categories.update(categoryId, { isArchived: true, updatedAt: now });
}

export async function restoreCategory(categoryId: string): Promise<void> {
  const now = new Date().toISOString();
  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'categories', categoryId), {
      isArchived: false,
      updatedAt: now,
    });
  }
  await db.categories.update(categoryId, { isArchived: false, updatedAt: now });
}

export async function deleteCategoryIfUnused(
  category: InventoryCategory,
  products: Product[],
): Promise<void> {
  const assignedCount = products.filter(
    (p) => !p.isDeleted && normalizeCategoryName(p.category) === category.normalizedName,
  ).length;
  if (assignedCount > 0) {
    throw new Error(
      `Cannot delete "${category.name}" because ${assignedCount} active product(s) use it. Reassign those products or archive this category instead.`,
    );
  }

  if (firestoreDb) {
    await deleteDoc(doc(firestoreDb, 'categories', category.id));
  }
  await db.categories.delete(category.id);
}

