import assert from 'node:assert/strict';
import test from 'node:test';
import { findCycles } from '../src/lib/matching.js';

test('finds one two-way exchange without reporting both starting orders', () => {
  const result = findCycles([
    { id: '1A', out: ['2A'] },
    { id: '2A', out: ['1A'] },
  ]);
  assert.equal(result.length, 1);
  assert.deepEqual([...result[0]].sort(), ['1A', '2A']);
});

test('deduplicates cycles that contain the same property set', () => {
  const result = findCycles([
    { id: '1A', out: ['2A', '3A'] },
    { id: '2A', out: ['3A', '1A'] },
    { id: '3A', out: ['1A', '2A'] },
  ]);
  const threeWay = result.filter((cycle) => cycle.length === 3);
  assert.equal(threeWay.length, 1);
});

test('does not report cycles longer than four properties', () => {
  const result = findCycles([
    { id: '1A', out: ['2A'] },
    { id: '2A', out: ['3A'] },
    { id: '3A', out: ['4A'] },
    { id: '4A', out: ['5A'] },
    { id: '5A', out: ['1A'] },
  ]);
  assert.equal(result.length, 0);
});

