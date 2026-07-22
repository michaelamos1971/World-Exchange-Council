export const ACTIVE_REGISTRATION_STATUSES = ['pending_payment', 'registered', 'attended'];

export const isActiveEventRegistration = (status) => ACTIVE_REGISTRATION_STATUSES.includes(status);

export const uniqueSelectedPropertyIds = (propertyIds = []) => [...new Set(propertyIds.filter(Boolean))];

export const getRegisteredUpcomingEvents = (events = [], today = new Date()) => {
  const startOfToday = new Date(today);
  startOfToday.setHours(0, 0, 0, 0);

  return events.filter((event) => {
    if (!event.isRegistered || event.status !== 'Open') return false;
    const startsAt = event.raw?.starts_at ? new Date(event.raw.starts_at) : new Date(event.date);
    return Number.isNaN(startsAt.getTime()) || startsAt >= startOfToday;
  });
};
