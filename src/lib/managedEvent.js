export const manageableEvents = (events) => events.filter((event) => !event.isExternal);

export function resolveManagedEvent(events, role, eventId) {
  return role === 'admin' && eventId
    ? manageableEvents(events).find((event) => event.id === eventId) || null
    : null;
}

export function readManagedEventId(storage, accountId) {
  if (!accountId) return '';
  try {
    return storage.getItem('wec:managed-event:' + accountId) || '';
  } catch {
    return '';
  }
}

export function writeManagedEventId(storage, accountId, eventId) {
  if (!accountId) return;
  try {
    const key = 'wec:managed-event:' + accountId;
    if (eventId) storage.setItem(key, eventId);
    else storage.removeItem(key);
  } catch {
    // The current workspace can still use the selection without storage.
  }
}
