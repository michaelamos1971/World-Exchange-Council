import test from 'node:test';
import assert from 'node:assert/strict';
import { motivationLabel, motivationOptions } from '../src/lib/motivation.js';

test('provides all ten motivation descriptions in scale order', () => {
  assert.equal(motivationOptions.length, 10);
  assert.deepEqual(motivationOptions.map((option) => option.value), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  assert.equal(motivationLabel(1), "1 - Won't Sell - 1031 exchange only");
  assert.equal(motivationLabel(10), '10 - Will pay to walk from Equity');
});
