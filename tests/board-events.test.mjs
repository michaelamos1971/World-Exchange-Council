import test from 'node:test';
import assert from 'node:assert/strict';

import { boardEventsForRole } from '../src/lib/boardEvents.js';

const events = [
  { id: 'e1', isRegistered: true },
  { id: 'e2', isRegistered: false },
  { id: 'e3', isRegistered: true },
];

test('administrators can choose any meeting or event for a board', () => {
  assert.deepEqual(boardEventsForRole(events, 'admin').map((event) => event.id), ['e1', 'e2', 'e3']);
});

test('members can revisit boards only for meetings and events they registered for', () => {
  assert.deepEqual(boardEventsForRole(events, 'member').map((event) => event.id), ['e1', 'e3']);
});

