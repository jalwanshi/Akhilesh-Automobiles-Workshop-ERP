import test from 'node:test';
import assert from 'node:assert/strict';
import { formatINR, formatDateIN, normalizeRegNumber } from '../src/utils/format.ts';
import { calculateWeightedAverageCostPaise, generateSkuCode } from '../src/features/inventory/inventoryCosting.ts';

test('formatINR formats paise accurately', () => {
  assert.equal(formatINR(100000), '₹1,000.00');
  assert.equal(formatINR(0), '₹0.00');
  assert.equal(formatINR(15550), '₹155.50');
});

test('normalizeRegNumber normalizes spaces and hyphens', () => {
  assert.equal(normalizeRegNumber('up 45 ab-1234'), 'UP45AB1234');
  assert.equal(normalizeRegNumber('UP-45-CD 9999'), 'UP45CD9999');
});

test('formatDateIN formats DD/MM/YYYY', () => {
  assert.equal(formatDateIN('2026-11-28T10:00:00.000Z').length, 10);
});

test('calculateWeightedAverageCostPaise handles positive and negative stock safely', () => {
  // 10 units @ ₹100 + 10 units @ ₹200 = 20 units @ ₹150
  assert.equal(calculateWeightedAverageCostPaise(10, 10000, 10, 20000), 15000);
  // Negative stock (-2) + 5 units @ ₹180 resets cleanly to ₹180
  assert.equal(calculateWeightedAverageCostPaise(-2, 10000, 5, 18000), 18000);
  // Invalid quantity throws
  assert.throws(() => calculateWeightedAverageCostPaise(10, 10000, 0, 15000));
});

test('generateSkuCode generates non-empty uppercase SKU', () => {
  const sku = generateSkuCode('Castrol Activ');
  assert.match(sku, /^AA-CAST-\d{4}$/);
});

import {
  convertToBaseUnits,
  formatMultiUnitBreakdown,
  getAvailableUnits,
  getBaseCostFromUnitCost,
  getUnitCostFromBaseCost,
} from '../src/features/inventory/packagingEngine.ts';
import type { Product } from '../src/types/inventory.ts';

function makePackagingProduct(): Product {
  return {
    id: 'prod-1',
    name: 'Hero Cylinder STD Kit',
    sku: 'HERO-CYL-01',
    category: 'Other Spare Parts',
    brand: 'Hero MotoCorp',
    purchasePricePaise: 50000,
    lastPurchasePricePaise: 50000,
    sellingPricePaise: 70000,
    currentStock: 100,
    minStockLevel: 10,
    unit: 'Piece',
    allowFractionalStock: false,
    packagingUnits: [
      { id: 'u-box', unitName: 'Box', conversionToBase: 10, isDefaultPurchase: true },
      { id: 'u-carton', unitName: 'Carton', conversionToBase: 40 },
    ],
    supplierId: null,
    description: '',
    barcode: '8901234567890',
    additionalBarcodes: ['8901234567899'],
    qrCode: 'QR-HERO-21K130LS',
    partNumber: '21K130LS',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
  };
}

test('packagingEngine converts carton/box/piece stock accurately (100 -> +2 boxes = 120 -> -1 box = 110 -> -2 pieces = 108)', () => {
  const prod = makePackagingProduct();
  const units = getAvailableUnits(prod);
  assert.equal(units.length, 3);

  let stock = prod.currentStock; // 100 pieces
  const add2Boxes = convertToBaseUnits(2, 'Box', prod);
  assert.equal(add2Boxes.baseQuantity, 20);
  stock += add2Boxes.baseQuantity;
  assert.equal(stock, 120);

  const sub1Box = convertToBaseUnits(1, 'Box', prod);
  assert.equal(sub1Box.baseQuantity, 10);
  stock -= sub1Box.baseQuantity;
  assert.equal(stock, 110);

  const sub2Pieces = convertToBaseUnits(2, 'Piece', prod);
  assert.equal(sub2Pieces.baseQuantity, 2);
  stock -= sub2Pieces.baseQuantity;
  assert.equal(stock, 108);

  const breakdown = formatMultiUnitBreakdown(stock, prod);
  assert.match(breakdown.join(' • '), /Carton/);
  assert.match(breakdown.join(' • '), /Piece/);
});

test('packagingEngine converts unit cost <-> base cost accurately', () => {
  const baseCost = getBaseCostFromUnitCost(500000, 10); // Rs 5000 per Box of 10 -> Rs 500/Piece
  assert.equal(baseCost, 50000);
  const boxCost = getUnitCostFromBaseCost(50000, 10);
  assert.equal(boxCost, 500000);
});

test('packagingEngine rejects fractional base units when allowFractionalStock is false', () => {
  const prod = makePackagingProduct();
  assert.throws(() => convertToBaseUnits(1.5, 'Piece', prod), /fractional/i);
});
