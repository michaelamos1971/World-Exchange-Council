import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyHaveWantDraft, isHaveWantDraftComplete } from '../src/lib/haveWant.js';

test('a new Have / Want row starts incomplete', () => {
  assert.equal(isHaveWantDraftComplete(emptyHaveWantDraft()), false);
});

test('Have / Want rows require a user, description, and valid type', () => {
  assert.equal(isHaveWantDraftComplete({ userId: 'user-1', description: 'Retail property', entryType: 'have', notes: '' }), true);
  assert.equal(isHaveWantDraftComplete({ userId: 'user-1', description: 'Income property', entryType: 'want', notes: '' }), true);
  assert.equal(isHaveWantDraftComplete({ userId: 'user-1', description: '   ', entryType: 'have', notes: '' }), false);
  assert.equal(isHaveWantDraftComplete({ userId: 'user-1', description: 'Cash', entryType: 'cash', notes: '' }), false);
});
