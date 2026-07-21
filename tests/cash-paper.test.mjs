import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyCashPaperDraft, isCashPaperDraftComplete } from '../src/lib/cashPaper.js';

test('creates a new blank cash and paper row', () => {
  assert.deepEqual(emptyCashPaperDraft(), { userId: '', amount: '', instrument: '', notes: '' });
});

test('only completes a row after user, positive amount, and instrument are entered', () => {
  assert.equal(isCashPaperDraftComplete({ userId: 'user-1', amount: '25000', instrument: 'cash' }), true);
  assert.equal(isCashPaperDraftComplete({ userId: 'user-1', amount: '', instrument: 'paper' }), false);
  assert.equal(isCashPaperDraftComplete({ userId: 'user-1', amount: '0', instrument: 'cash' }), false);
  assert.equal(isCashPaperDraftComplete({ userId: 'user-1', amount: '25000', instrument: '' }), false);
});
