export const boardEventsForRole = (events = [], role = 'member') => (
  role === 'admin' ? events : events.filter((event) => event.isRegistered)
);

