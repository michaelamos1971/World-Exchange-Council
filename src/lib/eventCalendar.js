const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const eventDate = (event) => {
  if (event?.raw?.starts_at) {
    const liveDate = new Date(event.raw.starts_at);
    if (!Number.isNaN(liveDate.getTime())) return liveDate;
  }

  const match = String(event?.date || '').match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})$/);
  if (!match) return null;
  const month = MONTHS.indexOf(match[1]);
  if (month < 0) return null;
  return new Date(Number(match[3]), month, Number(match[2]), 12, 0, 0);
};

export const calendarDateKey = (date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0'),
].join('-');

export const calendarMonthDays = (monthDate) => {
  const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1, 12, 0, 0);
  const firstVisible = new Date(first);
  firstVisible.setDate(first.getDate() - first.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(firstVisible);
    date.setDate(firstVisible.getDate() + index);
    return {
      date,
      key: calendarDateKey(date),
      inCurrentMonth: date.getMonth() === monthDate.getMonth(),
    };
  });
};

export const eventsByCalendarDate = (events) => events.reduce((grouped, event) => {
  const date = eventDate(event);
  if (!date) return grouped;
  const key = calendarDateKey(date);
  grouped[key] = [...(grouped[key] || []), event];
  return grouped;
}, {});

export const monthLabel = (monthDate) => new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
}).format(monthDate);
