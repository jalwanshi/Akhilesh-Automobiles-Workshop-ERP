import { db } from '@/lib/dexie';
import type { Product } from '@/types/inventory';
import { findProductByIdentifier, listProducts } from '../inventoryService';

export interface ParsedProductScanData {
  barcode: string;
  name?: string;
  brand?: string;
  sku?: string;
  category?: string;
  purchasePriceRupees?: string;
  sellingPriceRupees?: string;
  currentStock?: string;
  minStockLevel?: string;
  unit?: string;
  description?: string;
  detectedFormat?: string;
}

export interface BarcodeLookupResult {
  rawCode: string;
  normalizedCode: string;
  parsedData: ParsedProductScanData;
  product: Product | null;
  isOfflineCache: boolean;
  isUnsupportedQr: boolean;
  unsupportedReason?: string;
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const k of keys) {
    const matchKey = Object.keys(obj).find((ok) => ok.toLowerCase() === k.toLowerCase());
    if (matchKey !== undefined) {
      const val = obj[matchKey];
      if (typeof val === 'string' && val.trim()) return val.trim();
      if (typeof val === 'number' && !Number.isNaN(val)) return String(val);
    }
  }
  return undefined;
}

/**
 * Parses standard 1D barcodes as well as structured QR codes
 * (JSON, Key:Value / Key=Value lines, or URL query parameters) into form-ready fields.
 */
export function parseScannedPayload(
  raw: string,
  formatName?: string,
): {
  code: string;
  parsedData: ParsedProductScanData;
  isUnsupportedQr: boolean;
  unsupportedReason?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      code: '',
      parsedData: { barcode: '', detectedFormat: formatName },
      isUnsupportedQr: true,
      unsupportedReason: 'Scanned code is empty.',
    };
  }

  // 1. JSON QR payload
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      const barcode =
        pickString(obj, ['barcode', 'ean', 'upc', 'code', 'sku', 'partNo', 'partNumber', 'id']) ??
        '';
      const name = pickString(obj, ['name', 'productName', 'title', 'item']);
      const brand = pickString(obj, ['brand', 'company', 'make', 'manufacturer']);
      const sku = pickString(obj, ['sku', 'partNo', 'partNumber']);
      const category = pickString(obj, ['category', 'cat']);
      const purchasePriceRupees = pickString(obj, [
        'purchasePrice',
        'purchaseRate',
        'cost',
        'cp',
        'rate',
      ]);
      const sellingPriceRupees = pickString(obj, ['sellingPrice', 'mrp', 'sp', 'price']);
      const currentStock = pickString(obj, ['currentStock', 'stock', 'qty', 'quantity']);
      const minStockLevel = pickString(obj, ['minStockLevel', 'minStock', 'minQty']);
      const unit = pickString(obj, ['unit', 'uom']);
      const description = pickString(obj, ['description', 'desc', 'notes', 'details']);

      if (!barcode && !name && !sku) {
        return {
          code: trimmed,
          parsedData: { barcode: '', detectedFormat: formatName },
          isUnsupportedQr: true,
          unsupportedReason: 'QR JSON does not contain recognizable product fields.',
        };
      }

      return {
        code: barcode || sku || name || trimmed,
        parsedData: {
          barcode: barcode || sku || '',
          name,
          brand,
          sku,
          category,
          purchasePriceRupees,
          sellingPriceRupees,
          currentStock,
          minStockLevel,
          unit,
          description,
          detectedFormat: formatName ?? 'QR_JSON',
        },
        isUnsupportedQr: false,
      };
    } catch {
      // Fall through if not valid JSON
    }
  }

  // 2. Multi-line Key: Value or Key=Value QR payload
  if (trimmed.includes('\n') && /[:=]/.test(trimmed)) {
    const obj: Record<string, unknown> = {};
    trimmed.split(/\r?\n/).forEach((line) => {
      const m = line.match(/^([^:=]+)[:=](.+)$/);
      if (m) {
        obj[m[1].trim()] = m[2].trim();
      }
    });
    if (Object.keys(obj).length > 0) {
      const barcode =
        pickString(obj, ['barcode', 'ean', 'code', 'sku', 'partno', 'part no']) ?? '';
      const name = pickString(obj, ['name', 'product', 'product name', 'item', 'title']);
      const brand = pickString(obj, ['brand', 'company', 'make']);
      const sku = pickString(obj, ['sku', 'partno', 'part no']);
      const category = pickString(obj, ['category']);
      const purchasePriceRupees = pickString(obj, ['purchase', 'purchase price', 'cost', 'rate']);
      const sellingPriceRupees = pickString(obj, ['selling', 'selling price', 'mrp', 'price']);
      const currentStock = pickString(obj, ['stock', 'qty', 'quantity']);
      const unit = pickString(obj, ['unit']);
      const description = pickString(obj, ['description', 'desc', 'notes']);

      if (barcode || name || sku) {
        return {
          code: barcode || sku || name || trimmed,
          parsedData: {
            barcode: barcode || sku || '',
            name,
            brand,
            sku,
            category,
            purchasePriceRupees,
            sellingPriceRupees,
            currentStock,
            unit,
            description,
            detectedFormat: formatName ?? 'QR_TEXT',
          },
          isUnsupportedQr: false,
        };
      }
    }
  }

  // 3. URL QR payload (extract product query params if present)
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const qObj: Record<string, unknown> = {};
      url.searchParams.forEach((v, k) => {
        qObj[k] = v;
      });
      const barcode =
        pickString(qObj, ['barcode', 'ean', 'sku', 'code', 'part']) ?? '';
      const name = pickString(qObj, ['name', 'product', 'title']);
      const brand = pickString(qObj, ['brand', 'company']);
      const sellingPriceRupees = pickString(qObj, ['mrp', 'price', 'sellingPrice']);
      const purchasePriceRupees = pickString(qObj, ['cost', 'purchasePrice', 'rate']);
      const category = pickString(qObj, ['category']);
      const unit = pickString(qObj, ['unit']);

      if (barcode || name) {
        return {
          code: barcode || name || trimmed,
          parsedData: {
            barcode,
            name,
            brand,
            sku: pickString(qObj, ['sku']),
            category,
            purchasePriceRupees,
            sellingPriceRupees,
            unit,
            detectedFormat: formatName ?? 'QR_URL',
          },
          isUnsupportedQr: false,
        };
      }
    } catch {
      // Ignore URL parse error
    }
    return {
      code: trimmed,
      parsedData: { barcode: '', detectedFormat: formatName },
      isUnsupportedQr: true,
      unsupportedReason: 'Scanned QR URL does not contain product parameters (barcode/name/mrp).',
    };
  }

  // 4. Standard 1D Barcode or plain SKU/Product code
  if (trimmed.length > 80 || /\s{3,}/.test(trimmed)) {
    return {
      code: trimmed,
      parsedData: { barcode: '', detectedFormat: formatName },
      isUnsupportedQr: true,
      unsupportedReason: 'Scanned QR text is too long or unsupported as a product barcode.',
    };
  }

  return {
    code: trimmed,
    parsedData: {
      barcode: trimmed,
      detectedFormat: formatName,
    },
    isUnsupportedQr: false,
  };
}

export async function lookupProductByCode(
  rawCode: string,
  formatName?: string,
): Promise<BarcodeLookupResult> {
  const parsed = parseScannedPayload(rawCode, formatName);
  if (parsed.isUnsupportedQr) {
    return {
      rawCode,
      normalizedCode: parsed.code,
      parsedData: parsed.parsedData,
      product: null,
      isOfflineCache: !navigator.onLine,
      isUnsupportedQr: true,
      unsupportedReason: parsed.unsupportedReason,
    };
  }

  const codeLower = parsed.code.toLowerCase();
  let products: Product[] = [];
  let isOfflineCache = !navigator.onLine;

  try {
    if (navigator.onLine) {
      products = await listProducts();
      isOfflineCache = false;
    } else {
      products = (await db.products.toArray()).filter((p) => !p.isDeleted);
      isOfflineCache = true;
    }
  } catch {
    products = (await db.products.toArray()).filter((p) => !p.isDeleted);
    isOfflineCache = true;
  }

  let matched =
    findProductByIdentifier(parsed.code, products) ??
    (parsed.parsedData.sku ? findProductByIdentifier(parsed.parsedData.sku, products) : null) ??
    products.find((p) => p.id === parsed.code) ??
    null;

  if (!matched) {
    const idMatch = await db.productIdentifiers
      .where('normalizedValue')
      .equals(codeLower.toUpperCase())
      .first();
    if (idMatch) {
      matched = products.find((p) => p.id === idMatch.productId) ?? null;
    }
  }

  return {
    rawCode,
    normalizedCode: parsed.code,
    parsedData: parsed.parsedData,
    product: matched,
    isOfflineCache,
    isUnsupportedQr: false,
  };
}
