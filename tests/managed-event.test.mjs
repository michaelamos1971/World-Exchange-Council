import test from 'node:test';
import assert from 'node:assert/strict';
import { readManagedEventId, resolveManagedEvent, writeManagedEventId } from '../src/lib/managedEvent.js';

test('management selection applies only to an admin and a council event', () => {
  const event = { id: 'council-event' };
  const events = [event, { id: 'external-event', isExternal: true }];
  assert.equal(resolveManagedEvent(events, 'admin', event.id), event);
  assert.equal(resolveManagedEvent(events, 'member', event.id), null);
  assert.equal(resolveManagedEvent(events, 'admin', 'external-event'), null);
  assert.equal(resolveManagedEvent(events, 'admin', 'removed-event'), null);
});

test('management selection persists per account and clears independently', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key),
    setItem: (key, eventId) => values.set(key, eventId),
    removeItem: (key) => values.delete(key),
  };
  writeManagedEventId(storage, 'admin-a', 'meeting-a');
  writeManagedEventId(storage, 'admin-b', 'meeting-b');
  assert.equal(readManagedEventId(storage, 'admin-a'), 'meeting-a');
  assert.equal(readManagedEventId(storage, 'admin-b'), 'meeting-b');
  writeManagedEventId(storage, 'admin-a', '');
  assert.equal(readManagedEventId(storage, 'admin-a'), '');
  assert.equal(readManagedEventId(storage, 'admin-b'), 'meeting-b');
});
