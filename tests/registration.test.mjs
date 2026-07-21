import test from 'node:test';
import assert from 'node:assert/strict';

import { isActiveEventRegistration } from '../src/lib/registration.js';

test('recognizes active and inactive event registration states', () => {
  assert.equal(isActiveEventRegistration('pending_payment'), true);
  assert.equal(isActiveEventRegistration('registered'), true);
  assert.equal(isActiveEventRegistration('attended'), true);
  assert.equal(isActiveEventRegistration('cancelled'), false);
  assert.equal(isActiveEventRegistration(null), false);
});
