/**
 * Calculates Weighted Average Cost in integer paise.
 * Guards against negative current stock and invalid quantities/costs.
 */
export function calculateWeightedAverageCostPaise(
  currentStock: number,
  currentAvgCostPaise: number,
  addedQty: number,
  newPurchaseCostPaise: number,
): number {
  if (addedQty <= 0 || newPurchaseCostPaise < 0 || !Number.isFinite(newPurchaseCostPaise)) {
    throw new Error('Invalid quantity or purchase cost for inventory valuation.');
  }
  if (currentStock <= 0) {
    return Math.round(newPurchaseCostPaise);
  }
  const totalValue = currentStock * currentAvgCostPaise + addedQty * newPurchaseCostPaise;
  const totalQty = currentStock + addedQty;
  return Math.round(totalValue / totalQty);
}

/**
 * Generates a clean SKU code from product name/category.
 */
export function generateSkuCode(name: string): string {
  const prefix =
    name
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4) || 'PART';
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `AA-${prefix}-${rand}`;
}

