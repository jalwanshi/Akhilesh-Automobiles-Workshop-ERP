import { db } from '@/lib/dexie';
import type { Product, ProductIdentifier } from '@/types/inventory';

const INVENTORY_SCHEMA_VERSION = 2;
const META_KEY = 'inventory_schema_version';

/**
 * Idempotent, non-destructive migration for legacy Product records.
 * Preserves all existing IDs, stock balances, pricing, and references.
 */
export async function runInventoryMigrationIfNeeded(products: Product[]): Promise<{
  migratedCount: number;
  version: number;
}> {
  const meta = await db.localMeta.get(META_KEY);
  const currentVer = typeof meta?.value === 'number' ? meta.value : 1;

  const now = new Date().toISOString();
  const identifiers: ProductIdentifier[] = [];
  let migratedCount = 0;

  for (const p of products) {
    const needsBackfill =
      !p.status || p.mrpPaise === undefined || p.reorderLevel === undefined;

    if (needsBackfill) {
      migratedCount++;
      await db.products.update(p.id, {
        status: p.status ?? 'Active',
        mrpPaise: p.mrpPaise ?? p.sellingPricePaise,
        reorderLevel: p.reorderLevel ?? p.minStockLevel,
        idealStockLevel: p.idealStockLevel ?? Math.max(p.minStockLevel * 3, 10),
      });
    }

    if (p.sku) {
      identifiers.push({
        id: `id_sku_${p.id}`,
        productId: p.id,
        type: 'sku',
        value: p.sku,
        normalizedValue: p.sku.trim().toUpperCase(),
        label: 'Internal SKU',
        createdAt: p.createdAt || now,
      });
    }
    if (p.barcode) {
      identifiers.push({
        id: `id_bar_${p.id}`,
        productId: p.id,
        type: 'barcode',
        value: p.barcode,
        normalizedValue: p.barcode.trim().toUpperCase(),
        label: 'Primary Barcode',
        createdAt: p.createdAt || now,
      });
    }
    if (p.partNumber) {
      identifiers.push({
        id: `id_pn_${p.id}`,
        productId: p.id,
        type: 'partNumber',
        value: p.partNumber,
        normalizedValue: p.partNumber.trim().toUpperCase(),
        label: 'Part Number',
        createdAt: p.createdAt || now,
      });
    }
  }

  if (identifiers.length > 0) {
    await db.productIdentifiers.bulkPut(identifiers);
  }

  if (currentVer < INVENTORY_SCHEMA_VERSION) {
    await db.localMeta.put({ key: META_KEY, value: INVENTORY_SCHEMA_VERSION });
  }

  return { migratedCount, version: INVENTORY_SCHEMA_VERSION };
}

