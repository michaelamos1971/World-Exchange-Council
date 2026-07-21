export function applyPropertyToZanderEntry(entry, propertyId, properties) {
  const property = properties.find((item) => item.id === propertyId);
  if (!property) return { ...entry, propertyId: '' };
  return {
    ...entry,
    propertyId: property.id,
    value: property.value === null || property.value === undefined ? '' : String(property.value),
    debt: property.debt === null || property.debt === undefined ? '' : String(property.debt),
  };
}

export function isZanderPropertyAvailable(board, entryId, propertyId) {
  return !board.some((entry) => entry.id !== entryId && entry.propertyId === propertyId);
}
