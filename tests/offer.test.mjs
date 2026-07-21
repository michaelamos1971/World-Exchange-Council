import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateOfferComparison, getOfferableProperties } from '../src/lib/offer.js';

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

test('only allows the signed-in user to offer their own properties', () => {
  const properties = [
    { id: 'ours-1', ownerId: 'current-user' },
    { id: 'theirs-1', ownerId: 'other-user' },
    { id: 'ours-2', ownerId: 'current-user' },
  ];

  assert.deepEqual(getOfferableProperties(properties, 'current-user', true).map((property) => property.id), ['ours-1', 'ours-2']);
  assert.deepEqual(getOfferableProperties(properties, 'current-user', false), properties);
});
