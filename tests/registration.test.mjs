import test from 'node:test';
import assert from 'node:assert/strict';

import { getRegisteredUpcomingEvents, isActiveEventRegistration, uniqueSelectedPropertyIds } from '../src/lib/registration.js';

test('recognizes active and inactive event registration states', () => {
  assert.equal(isActiveEventRegistration('pending_payment'), true);
  assert.equal(isActiveEventRegistration('registered'), true);
  assert.equal(isActiveEventRegistration('attended'), true);
  assert.equal(isActiveEventRegistration('cancelled'), false);
  assert.equal(isActiveEventRegistration(null), false);
});

test('keeps only unique selected property ids', () => {
  assert.deepEqual(uniqueSelectedPropertyIds(['p1', 'p2', 'p1', '', null]), ['p1', 'p2']);
});

test('shows only active future events registered by the current user', () => {
  const events = [
    { id: 'registered', date: 'August 14, 2026', status: 'Open', isRegistered: true },
    { id: 'not-registered', date: 'August 15, 2026', status: 'Open', isRegistered: false },
    { id: 'past', date: 'July 1, 2026', status: 'Open', isRegistered: true },
    { id: 'cancelled-event', date: 'August 16, 2026', status: 'Cancelled', isRegistered: true },
  ];

  assert.deepEqual(
    getRegisteredUpcomingEvents(events, new Date(2026, 6, 21)).map((event) => event.id),
    ['registered'],
  );
});
