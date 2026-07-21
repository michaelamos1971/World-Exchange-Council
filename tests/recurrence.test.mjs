import test from 'node:test';
import assert from 'node:assert/strict';

import { expandEventOccurrences, recurrenceLabel } from '../src/lib/recurrence.js';

test('creates weekly occurrences on the selected weekday through the ending date', () => {
  const occurrences = expandEventOccurrences({
    startsAt: '2026-08-03T09:00:00',
    endsAt: '2026-08-03T10:30:00',
    recurrenceFrequency: 'weekly',
    recurrenceDayOfWeek: 3,
    recurrenceEndsOn: '2026-08-31',
  });
  assert.equal(occurrences.length, 4);
  assert.ok(occurrences.every((occurrence) => new Date(occurrence.startsAt).getDay() === 3));
  assert.ok(occurrences.every((occurrence) => new Date(occurrence.endsAt) - new Date(occurrence.startsAt) === 90 * 60 * 1000));
});

test('creates monthly occurrences on an ordinal weekday', () => {
  const occurrences = expandEventOccurrences({
    startsAt: '2026-07-01T14:00:00',
    endsAt: '2026-07-01T15:00:00',
    recurrenceFrequency: 'monthly',
    recurrenceDayOfWeek: 2,
    recurrenceWeekOfMonth: 2,
    recurrenceEndsOn: '2026-10-31',
  });
  assert.equal(occurrences.length, 4);
  assert.ok(occurrences.every((occurrence) => {
    const date = new Date(occurrence.startsAt);
    return date.getDay() === 2 && date.getDate() >= 8 && date.getDate() <= 14;
  }));
});

test('supports the last weekday of each month and describes the schedule', () => {
  const occurrences = expandEventOccurrences({
    startsAt: '2026-07-01T10:00:00',
    endsAt: '2026-07-01T11:00:00',
    recurrenceFrequency: 'monthly',
    recurrenceDayOfWeek: 5,
    recurrenceWeekOfMonth: -1,
    recurrenceEndsOn: '2026-09-30',
  });
  assert.equal(occurrences.length, 3);
  assert.ok(occurrences.every((occurrence) => {
    const date = new Date(occurrence.startsAt);
    const nextWeek = new Date(date);
    nextWeek.setDate(date.getDate() + 7);
    return date.getDay() === 5 && nextWeek.getMonth() !== date.getMonth();
  }));
  assert.match(recurrenceLabel('monthly', 5, -1, '2026-09-30'), /last Friday/i);
});
