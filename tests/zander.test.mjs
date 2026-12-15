import assert from 'node:assert/strict';
import test from 'node:test';
import { applyPropertyToZanderEntry, calculateZanderBoots, isZanderPropertyAvailable, refreshZanderPropertyDetails, removeZanderSelfReference, removeZanderTable, updateZanderRelationship } from '../src/lib/zander.js';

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

const bootTable = (id, value, debt, options = {}) => ({
  id, propertyId: 'p' + id, value, debt, in: [], out: [], ...options,
});

test('Boot uses the first matching Out table and assigns the difference to the lower-equity property', () => {
  const source = bootTable('3', '300000.12', '250000.02', { out: ['99', '2', '1', '4'] });
  const board = [
    bootTable('1', '120000.30', '20000.10', { in: ['3'], out: ['3'] }),
    bootTable('2', '200000', '0', { in: [] }),
    source,
    bootTable('4', '55000', '0', { in: ['3'] }),
  ];
  source.in.push('1');
  const result = calculateZanderBoots(board);
  assert.deepEqual(result.get('3'), {
    amount: 50000.10, targetTableId: '1', payerTableId: '3', receiverTableId: '1',
  });
  assert.deepEqual(result.get('1'), {
    amount: 50000.10, targetTableId: '3', payerTableId: '3', receiverTableId: '1',
  });
});

test('Boot updates with equity changes, distinguishes a known zero, and stays blank without a match or complete values', () => {
  const source = bootTable('2', '75', '0', { out: ['1', '3'] });
  const target = bootTable('1', '100', '25', { in: ['2'] });
  const later = bootTable('3', '120', '0', { in: ['2'] });
  assert.equal(calculateZanderBoots([target, source, later]).get('2').amount, 0);
  assert.equal(calculateZanderBoots([{ ...target, debt: '' }, source, later]).has('2'), false);
  assert.deepEqual(calculateZanderBoots([{ ...target, debt: '50' }, source, later]).get('2'), {
    amount: 25, targetTableId: '1', payerTableId: '1', receiverTableId: '2',
  });
  assert.equal(calculateZanderBoots([target, { ...source, propertyId: '' }, later]).has('2'), false);
});

test('reopening a saved Zander board prefers current title, identifier and finances for the same registered property ID', () => {
  const saved = [
    { id: '1', propertyId: '2d-id', propertyTitle: 'Old title', propertyCode: '2C', value: '10000', debt: '1000', in: ['2'], out: ['2'] },
    { id: '2', propertyId: 'archived', propertyTitle: 'Historical details', value: '2500', debt: '0', in: ['1'], out: ['1'] },
  ];
  const verified = refreshZanderPropertyDetails(saved, [
    { id: 'another-id', title: 'Unrelated property', eventDisplayCode: '2C', value: 500, debt: 0 },
    { id: '2d-id', title: 'Updated title', eventDisplayCode: '2D', value: 24000, debt: 4000 },
  ]);
  assert.equal(verified[0].propertyTitle, 'Updated title');
  assert.equal(verified[0].propertyCode, '2D');
  assert.equal(verified[0].value, '24000');
  assert.equal(verified[0].debt, '4000');
  assert.deepEqual(verified[0].out, ['2']);
  assert.equal(verified[1], saved[1]);
  assert.equal(saved[0].propertyTitle, 'Old title');
  assert.equal(calculateZanderBoots(verified).get('1').amount, 17500);
});
