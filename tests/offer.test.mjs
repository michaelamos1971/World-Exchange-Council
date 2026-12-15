import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateOfferComparison, canManageOffer, getOfferableProperties } from '../src/lib/offer.js';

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

test('compares cash at face value and leaves boot blank for an unpriced Have / Want entry', () => {
  const property = { value: 800000, debt: 250000 };
  const cash = { value: 100000, debt: 0 };
  assert.equal(calculateOfferComparison(property, cash).theirsBoot, 450000);
  assert.deepEqual(calculateOfferComparison(cash, { value: null, debt: null }), {
    oursEquity: 100000, theirsEquity: null, boot: null, oursBoot: null, theirsBoot: null,
  });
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

test('allows the creator and admins to manage offers, while recipients can only review them', () => {
  const offer = { creatorId: 'maker', recipientId: 'recipient' };
  assert.equal(canManageOffer(offer, 'maker', 'member'), true);
  assert.equal(canManageOffer(offer, 'recipient', 'member'), false);
  assert.equal(canManageOffer(offer, 'administrator', 'admin'), true);
  assert.equal(canManageOffer(offer, undefined, 'admin'), false);
});
