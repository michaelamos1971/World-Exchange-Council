import test from 'node:test';
import assert from 'node:assert/strict';

import { northAmerican1031Events } from '../src/lib/northAmerican1031Events.js';

test('the North American 1031 calendar contains all 18 researched listings', () => {
  assert.equal(northAmerican1031Events.length, 18);
  assert.equal(new Set(northAmerican1031Events.map((event) => event.id)).size, 18);
});

test('every external listing includes a date, location, and authoritative organizer link', () => {
  for (const event of northAmerican1031Events) {
    assert.match(event.date, /2026/);
    assert.ok(event.location);
    assert.ok(event.sourceName);
    assert.match(event.sourceUrl, /^https:\/\//);
    assert.equal(event.isExternal, true);
  }
});
