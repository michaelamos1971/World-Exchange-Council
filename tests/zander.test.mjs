import assert from 'node:assert/strict';
import test from 'node:test';
import { applyPropertyToZanderEntry, isZanderPropertyAvailable, removeZanderSelfReference, removeZanderTable, updateZanderRelationship } from '../src/lib/zander.js';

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

test('entering a target table in Out automatically adds the source table to target In', () => {
  const board = [
    { id: '1', in: ['', '', '', ''], out: ['', '', '', ''] },
    { id: '2', in: ['', '', '', ''], out: ['', '', '', ''] },
  ];
  const updated = updateZanderRelationship(board, '1', 'out', 0, '2');
  assert.equal(updated[0].out[0], '2');
  assert.equal(updated[1].in[0], '1');
});

test('changing an Out target moves its automatic In relationship', () => {
  const board = [
    { id: '1', in: ['', '', '', ''], out: ['2', '', '', ''] },
    { id: '2', in: ['1', '', '', ''], out: ['', '', '', ''] },
    { id: '3', in: ['', '', '', ''], out: ['', '', '', ''] },
  ];
  const updated = updateZanderRelationship(board, '1', 'out', 0, '3');
  assert.equal(updated[1].in.includes('1'), false);
  assert.equal(updated[2].in.includes('1'), true);
});

test('clearing Out removes the corresponding automatic In relationship', () => {
  const board = [
    { id: '1', in: ['', '', '', ''], out: ['2', '', '', ''] },
    { id: '2', in: ['1', '', '', ''], out: ['', '', '', ''] },
  ];
  const updated = updateZanderRelationship(board, '1', 'out', 0, '');
  assert.equal(updated[1].in.includes('1'), false);
});

test('a table cannot remain in and out to itself', () => {
  const board = [{ id: '1', in: ['', '', '', ''], out: ['', '', '', ''] }];
  const withSelfOut = updateZanderRelationship(board, '1', 'out', 0, '1');
  const withoutSelfOut = removeZanderSelfReference(withSelfOut, '1', 'out', 0);
  assert.equal(withoutSelfOut[0].out.includes('1'), false);
  assert.equal(withoutSelfOut[0].in.includes('1'), false);

  const withSelfIn = updateZanderRelationship(board, '1', 'in', 0, '1');
  const withoutSelfIn = removeZanderSelfReference(withSelfIn, '1', 'in', 0);
  assert.equal(withoutSelfIn[0].in.includes('1'), false);
});

test('every table after table 1 remains Out to table 1 in its first row', () => {
  const board = [
    { id: '1', in: ['2', '', '', ''], out: ['', '', '', ''] },
    { id: '2', in: ['', '', '', ''], out: ['1', '', '', ''] },
  ];
  const cleared = updateZanderRelationship(board, '2', 'out', 0, '');
  assert.equal(cleared[1].out[0], '1');
  const changed = updateZanderRelationship(board, '2', 'out', 0, '7');
  assert.equal(changed[1].out[0], '1');
});

test('removing a table renumbers surviving relationships and repairs the required link to table 1', () => {
  const original = [
    { id: '1', propertyId: 'remove', in: ['2', '3'], out: ['2'] },
    { id: '2', propertyId: 'keep-a', in: ['1', '3'], out: ['1', '3'] },
    { id: '3', propertyId: 'keep-b', in: ['2'], out: ['1', '2'] },
  ];
  const remaining = removeZanderTable(original, '1');
  assert.deepEqual(remaining.map((item) => [item.id, item.propertyId]), [['1', 'keep-a'], ['2', 'keep-b']]);
  assert.deepEqual(remaining[0].out.filter(Boolean), ['2']);
  assert.deepEqual(remaining[0].in.filter(Boolean), ['2']);
  assert.deepEqual(remaining[1].out.filter(Boolean), ['1']);
  assert.deepEqual(remaining[1].in.filter(Boolean), ['1']);
  assert.equal(original[0].propertyId, 'remove');
});

test('removing a middle table clears links to it while retaining links between other properties', () => {
  const board = [
    { id: '1', in: ['2', '3'], out: ['2', '3'] },
    { id: '2', in: ['1'], out: ['1'] },
    { id: '3', in: ['1'], out: ['1'] },
  ];
  const remaining = removeZanderTable(board, '2');
  assert.deepEqual(remaining.map((item) => item.id), ['1', '2']);
  assert.deepEqual(remaining[0].out.filter(Boolean), ['2']);
  assert.deepEqual(remaining[0].in.filter(Boolean), ['2']);
  assert.deepEqual(removeZanderTable([board[0]], '1'), []);
});
