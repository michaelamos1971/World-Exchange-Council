import assert from 'node:assert/strict';
import test from 'node:test';
import { applyPropertyToZanderEntry, isZanderPropertyAvailable } from '../src/lib/zander.js';

test('selecting a registered property assigns it and populates Value and Debt', () => {
  const entry = { id: '1', propertyId: '', value: '', debt: '', boot: '5000' };
  const updated = applyPropertyToZanderEntry(entry, 'property-2', [
    { id: 'property-2', title: 'Main Street Office', value: 1250000, debt: 400000 },
  ]);
  assert.equal(updated.propertyId, 'property-2');
  assert.equal(updated.value, '1250000');
  assert.equal(updated.debt, '400000');
  assert.equal(updated.boot, '5000');
});

test('an unavailable property selection is cleared without changing financial entries', () => {
  const entry = { id: '1', propertyId: 'old', value: '10', debt: '2' };
  assert.deepEqual(applyPropertyToZanderEntry(entry, 'missing', []), { ...entry, propertyId: '' });
});

test('a property assigned to another Zander table is unavailable', () => {
  const board = [
    { id: '1', propertyId: 'property-1' },
    { id: '2', propertyId: 'property-2' },
  ];
  assert.equal(isZanderPropertyAvailable(board, '2', 'property-1'), false);
  assert.equal(isZanderPropertyAvailable(board, '1', 'property-1'), true);
  assert.equal(isZanderPropertyAvailable(board, '2', 'property-3'), true);
});
