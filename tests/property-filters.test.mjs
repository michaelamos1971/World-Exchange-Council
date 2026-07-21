import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_PROPERTY_FILTERS, filterProperties, getPropertyState } from '../src/lib/propertyFilters.js';

const properties = [
  { id: '1', ownerId: 'user-1', ownerName: 'Jordan Ellis', title: 'Riverside Office', address: 'Greenville, SC', state: 'SC', type: 'Commercial', value: 1_850_000, debt: 620_000, motivation: 8 },
  { id: '2', ownerId: 'user-2', ownerName: 'Terry Lawson', title: 'Oak Hill Apartments', address: 'Charlotte, NC 28202', type: 'Apartments', value: 1_240_000, debt: 410_000, motivation: 6 },
  { id: '3', ownerId: 'user-1', ownerName: 'Jordan Ellis', title: 'Development Land', address: 'Anderson, SC', type: 'Land · Commercial', value: 780_000, debt: 0, motivation: 4 },
];

test('filters by user name, property type, state, and motivation', () => {
  assert.deepEqual(filterProperties(properties, '', { ...EMPTY_PROPERTY_FILTERS, ownerId: 'user-1' }).map((property) => property.id), ['1', '3']);
  assert.deepEqual(filterProperties(properties, '', { ...EMPTY_PROPERTY_FILTERS, type: 'Commercial' }).map((property) => property.id), ['1']);
  assert.deepEqual(filterProperties(properties, '', { ...EMPTY_PROPERTY_FILTERS, state: 'SC' }).map((property) => property.id), ['1', '3']);
  assert.deepEqual(filterProperties(properties, '', { ...EMPTY_PROPERTY_FILTERS, motivation: '6' }).map((property) => property.id), ['2']);
});

test('filters value, debt, and calculated equity with inclusive ranges', () => {
  assert.deepEqual(filterProperties(properties, '', { ...EMPTY_PROPERTY_FILTERS, valueMin: '1000000', valueMax: '1500000' }).map((property) => property.id), ['2']);
  assert.deepEqual(filterProperties(properties, '', { ...EMPTY_PROPERTY_FILTERS, debtMax: '410000' }).map((property) => property.id), ['2', '3']);
  assert.deepEqual(filterProperties(properties, '', { ...EMPTY_PROPERTY_FILTERS, equityMin: '800000', equityMax: '1230000' }).map((property) => property.id), ['1', '2']);
});

test('combines search text with active filters and derives state from address', () => {
  assert.equal(getPropertyState(properties[1]), 'NC');
  assert.deepEqual(filterProperties(properties, 'land', { ...EMPTY_PROPERTY_FILTERS, state: 'SC' }).map((property) => property.id), ['3']);
});
