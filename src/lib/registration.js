export const ACTIVE_REGISTRATION_STATUSES = ['pending_payment', 'registered', 'attended'];

export const isActiveEventRegistration = (status) => ACTIVE_REGISTRATION_STATUSES.includes(status);

export const uniqueSelectedPropertyIds = (propertyIds = []) => [...new Set(propertyIds.filter(Boolean))];
