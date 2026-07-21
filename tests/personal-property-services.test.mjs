import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyPersonalPropertyServiceDraft, isPersonalPropertyServiceDraftComplete } from '../src/lib/personalPropertyServices.js';

test('a new personal property and services row starts incomplete', () => {
  assert.equal(isPersonalPropertyServiceDraftComplete(emptyPersonalPropertyServiceDraft()), false);
});

test('personal property and service rows require a user, positive value, and valid type', () => {
  assert.equal(isPersonalPropertyServiceDraftComplete({ userId: 'user-1', value: '2500', resourceType: 'personal_property', notes: '' }), true);
  assert.equal(isPersonalPropertyServiceDraftComplete({ userId: 'user-1', value: '100', resourceType: 'service', notes: 'Consulting' }), true);
  assert.equal(isPersonalPropertyServiceDraftComplete({ userId: 'user-1', value: '0', resourceType: 'service', notes: '' }), false);
  assert.equal(isPersonalPropertyServiceDraftComplete({ userId: 'user-1', value: '100', resourceType: 'cash', notes: '' }), false);
});
