import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateOfferComparison } from '../src/lib/offer.js';

test('calculates equity as value minus debt', () => {
  const result = calculateOfferComparison({ value: 800000, debt: 250000 }, { value: 625000, debt: 125000 });
  assert.equal(result.oursEquity, 550000);
  assert.equal(result.theirsEquity, 500000);
});

test('assigns balancing boot to the lower-equity side', () => {
  const result = calculateOfferComparison({ value: 800000, debt: 250000 }, { value: 625000, debt: 125000 });
  assert.equal(result.boot, 50000);
  assert.equal(result.oursBoot, 0);
  assert.equal(result.theirsBoot, 50000);
});
