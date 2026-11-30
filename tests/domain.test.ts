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
