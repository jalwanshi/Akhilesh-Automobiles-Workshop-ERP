import type { Product, ProductPackagingUnit } from '@/types/inventory';

export interface ResolvedPackagingUnit {
  id: string;
  unitName: string;
  conversionToBase: number;
  isBase: boolean;
  allowFractions: boolean;
}

/**
 * Returns the product's authoritative base unit (factor 1) plus all configured packaging units.
 */
export function getAvailableUnits(product: Pick<Product, 'unit' | 'packagingUnits' | 'allowFractionalStock'>): ResolvedPackagingUnit[] {
  const baseName = product.unit?.trim() || 'Piece';
  const baseAllowFractions = Boolean(product.allowFractionalStock);
  const units: ResolvedPackagingUnit[] = [
    {
      id: 'base',
      unitName: baseName,
      conversionToBase: 1,
      isBase: true,
      allowFractions: baseAllowFractions,
    },
  ];

  for (const pkg of product.packagingUnits ?? []) {
    if (!pkg.unitName.trim() || pkg.conversionToBase <= 0) continue;
    if (pkg.unitName.trim().toLowerCase() === baseName.toLowerCase()) continue;
    units.push({
      id: pkg.id,
      unitName: pkg.unitName.trim(),
      conversionToBase: pkg.conversionToBase,
      isBase: false,
      allowFractions: Boolean(pkg.allowFractions ?? baseAllowFractions),
    });
  }
  return units;
}

/**
 * Converts a quantity in a selected packaging unit into authoritative base units.
 * Guards against negative/zero or disallowed fractional base quantities.
 */
export function convertToBaseUnits(
  quantity: number,
  unitName: string,
  product: Pick<Product, 'unit' | 'packagingUnits' | 'allowFractionalStock'>,
): { baseQuantity: number; conversionFactor: number; resolvedUnitName: string } {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error('Quantity must be greater than zero.');
  }

  const available = getAvailableUnits(product);
  const match = available.find(
    (u) => u.unitName.toLowerCase() === unitName.trim().toLowerCase(),
  );

  const factor = match ? match.conversionToBase : 1;
  const resolvedUnitName = match ? match.unitName : product.unit || unitName;
  const rawBase = quantity * factor;
  const baseQuantity = Math.round(rawBase * 1000) / 1000;

  if (!product.allowFractionalStock && !Number.isInteger(baseQuantity)) {
    throw new Error(
      `Fractional base quantity (${baseQuantity} ${product.unit}) is not permitted for this item.`,
    );
  }

  return {
    baseQuantity,
    conversionFactor: factor,
    resolvedUnitName,
  };
}

/**
 * Computes alternate unit representations of the authoritative base stock
 * (e.g. "10 Cartons", "100 Boxes", "400 Pieces") without storing separate balances.
 */
export function formatMultiUnitBreakdown(
  baseStock: number,
  product: Pick<Product, 'unit' | 'packagingUnits'>,
): string[] {
  const baseName = product.unit?.trim() || 'Piece';
  const pkgs: ProductPackagingUnit[] = [...(product.packagingUnits ?? [])]
    .filter((p) => p.conversionToBase > 1 && p.unitName.trim())
    .sort((a, b) => b.conversionToBase - a.conversionToBase);

  const lines: string[] = [];
  for (const pkg of pkgs) {
    const equiv = baseStock / pkg.conversionToBase;
    const formatted = Number.isInteger(equiv) ? String(equiv) : equiv.toFixed(2);
    lines.push(`${formatted} ${pkg.unitName}${equiv === 1 ? '' : 's'}`);
  }
  lines.push(`${baseStock} ${baseName}${baseStock === 1 ? '' : 's'}`);
  return lines;
}

export function getBaseCostFromUnitCost(unitCostPaise: number, conversionToBase: number): number {
  if (conversionToBase <= 0) return Math.round(unitCostPaise);
  return Math.round(unitCostPaise / conversionToBase);
}

export function getUnitCostFromBaseCost(baseCostPaise: number, conversionToBase: number): number {
  return Math.round(baseCostPaise * Math.max(1, conversionToBase));
}

