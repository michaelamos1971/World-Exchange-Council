export const recurrenceDays = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

export const recurrenceWeeks = [
  { value: 1, label: 'First' },
  { value: 2, label: 'Second' },
  { value: 3, label: 'Third' },
  { value: 4, label: 'Fourth' },
  { value: 5, label: 'Fifth' },
  { value: -1, label: 'Last' },
];

const localEndOfDay = (dateText) => {
  const [year, month, day] = String(dateText || '').split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day, 23, 59, 59, 999) : null;
};

const monthlyOccurrence = (year, month, dayOfWeek, weekOfMonth, timeSource) => {
  let date;
  if (weekOfMonth === -1) {
    date = new Date(year, month + 1, 0, timeSource.getHours(), timeSource.getMinutes(), timeSource.getSeconds());
    date.setDate(date.getDate() - ((date.getDay() - dayOfWeek + 7) % 7));
  } else {
    date = new Date(year, month, 1, timeSource.getHours(), timeSource.getMinutes(), timeSource.getSeconds());
    date.setDate(1 + ((dayOfWeek - date.getDay() + 7) % 7) + ((weekOfMonth - 1) * 7));
    if (date.getMonth() !== month) return null;
  }
  return date;
};

export const expandEventOccurrences = ({ startsAt, endsAt, recurrenceFrequency = 'none', recurrenceDayOfWeek, recurrenceWeekOfMonth, recurrenceEndsOn }) => {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw new Error('The event end time must be after its start time.');
  }
  if (recurrenceFrequency === 'none') return [{ startsAt: start.toISOString(), endsAt: end.toISOString() }];

  const repeatUntil = localEndOfDay(recurrenceEndsOn);
  if (!repeatUntil || repeatUntil < start) throw new Error('Choose a recurrence ending date on or after the first event date.');
  const dayOfWeek = Number(recurrenceDayOfWeek);
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) throw new Error('Choose a day of the week for the recurring event.');

  const duration = end.getTime() - start.getTime();
  const starts = [];
  if (recurrenceFrequency === 'weekly') {
    const first = new Date(start);
    first.setDate(first.getDate() + ((dayOfWeek - first.getDay() + 7) % 7));
    for (let occurrence = new Date(first); occurrence <= repeatUntil && starts.length < 260; occurrence.setDate(occurrence.getDate() + 7)) {
      starts.push(new Date(occurrence));
    }
  } else if (recurrenceFrequency === 'monthly') {
    const weekOfMonth = Number(recurrenceWeekOfMonth);
    if (![1, 2, 3, 4, 5, -1].includes(weekOfMonth)) throw new Error('Choose which week of the month the event occurs.');
    const cursor = new Date(start.getFullYear(), start.getMonth(), 1, 12);
    while (cursor <= repeatUntil && starts.length < 120) {
      const occurrence = monthlyOccurrence(cursor.getFullYear(), cursor.getMonth(), dayOfWeek, weekOfMonth, start);
      if (occurrence && occurrence >= start && occurrence <= repeatUntil) starts.push(occurrence);
      cursor.setMonth(cursor.getMonth() + 1);
    }
  } else {
    throw new Error('Choose a valid recurrence frequency.');
  }

  if (!starts.length) throw new Error('The recurrence settings do not create any event dates before the ending date.');
  return starts.map((occurrenceStart) => ({
    startsAt: occurrenceStart.toISOString(),
    endsAt: new Date(occurrenceStart.getTime() + duration).toISOString(),
  }));
};

export const recurrenceLabel = (frequency, dayOfWeek, weekOfMonth, endsOn) => {
  if (!frequency || frequency === 'none') return '';
  const day = recurrenceDays.find((option) => option.value === Number(dayOfWeek))?.label || 'selected day';
  const end = endsOn ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${endsOn}T12:00:00`)) : '';
  if (frequency === 'weekly') return `Repeats weekly on ${day}${end ? ` through ${end}` : ''}`;
  const week = recurrenceWeeks.find((option) => option.value === Number(weekOfMonth))?.label || 'Selected';
  return `Repeats monthly on the ${week.toLowerCase()} ${day}${end ? ` through ${end}` : ''}`;
};
