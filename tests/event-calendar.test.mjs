import test from 'node:test';
import assert from 'node:assert/strict';

import { calendarDateKey, calendarMonthDays, eventDate, eventsByCalendarDate, monthLabel } from '../src/lib/eventCalendar.js';

test('builds a complete Sunday-through-Saturday month grid', () => {
  const days = calendarMonthDays(new Date(2026, 6, 1));
  assert.equal(days.length, 42);
  assert.equal(days[0].date.getDay(), 0);
  assert.equal(days[41].date.getDay(), 6);
  assert.equal(days.filter((day) => day.inCurrentMonth).length, 31);
});

test('groups multiple events on the same calendar day', () => {
  const events = [
    { id: 'a', date: 'August 19, 2026' },
    { id: 'b', date: 'August 19, 2026' },
    { id: 'c', date: 'August 20, 2026' },
  ];
  const grouped = eventsByCalendarDate(events);
  assert.equal(grouped['2026-08-19'].length, 2);
  assert.equal(grouped['2026-08-20'].length, 1);
});

test('parses display dates and formats calendar labels', () => {
  const parsed = eventDate({ date: 'September 23, 2026' });
  assert.equal(calendarDateKey(parsed), '2026-09-23');
  assert.equal(monthLabel(parsed), 'September 2026');
});
