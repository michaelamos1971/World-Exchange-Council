import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateOfferComparison, canManageOffer, eventOfferGroupsForSide, getOfferableProperties } from '../src/lib/offer.js';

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

test('members offer their own event assets and can request assets from other participants', () => {
  const groups = [
    { title: 'Cash and Paper', assets: [{ key: 'cash_paper:1', ownerId: 'me' }, { key: 'cash_paper:2', ownerId: 'other' }] },
    { title: 'Properties', assets: [{ key: 'property:1' }] },
    { title: 'Have / Want', assets: [{ key: 'have_want:1', ownerId: 'me' }] },
  ];
  const keys = (role, offered) => eventOfferGroupsForSide(groups, 'me', role, offered).flatMap(({ assets }) => assets.map((asset) => asset.key));
  assert.deepEqual(keys('member', true), ['cash_paper:1', 'have_want:1']);
  assert.deepEqual(keys('member', false), ['cash_paper:2', 'property:1']);
  assert.deepEqual(keys('admin', true), keys('admin', false));
  assert.equal(keys('admin', true).length, 4);
});
