export const EMPTY_PROPERTY_FILTERS = {
  ownerId: '',
  type: '',
  state: '',
  valueMin: '',
  valueMax: '',
  debtMin: '',
  debtMax: '',
  equityMin: '',
  equityMax: '',
  motivation: '',
};

export function getPropertyState(property) {
  if (property.state) return String(property.state).trim().toUpperCase();

  const addressParts = String(property.address || '').split(',').map((part) => part.trim());
  const stateAndPostalCode = addressParts.at(-1) || '';
  return stateAndPostalCode.match(/^([A-Za-z]{2})(?:\s+\d{5}(?:-\d{4})?)?$/)?.[1]?.toUpperCase() || '';
}

function meetsMinimum(value, minimum) {
  return minimum === '' || value >= Number(minimum);
}

function meetsMaximum(value, maximum) {
  return maximum === '' || value <= Number(maximum);
}

export function filterProperties(properties, query, filters) {
  const normalizedQuery = String(query || '').trim().toLowerCase();

  return properties.filter((property) => {
    const value = Number(property.value || 0);
    const debt = Number(property.debt || 0);
    const equity = value - debt;
    const state = getPropertyState(property);
    const matchesSearch = !normalizedQuery || `${property.title || ''} ${property.address || ''} ${property.type || ''} ${property.ownerName || ''}`.toLowerCase().includes(normalizedQuery);

    return matchesSearch
      && (!filters.ownerId || property.ownerId === filters.ownerId)
      && (!filters.type || property.type === filters.type)
      && (!filters.state || state === filters.state)
      && (!filters.motivation || Number(property.motivation) === Number(filters.motivation))
      && meetsMinimum(value, filters.valueMin)
      && meetsMaximum(value, filters.valueMax)
      && meetsMinimum(debt, filters.debtMin)
      && meetsMaximum(debt, filters.debtMax)
      && meetsMinimum(equity, filters.equityMin)
      && meetsMaximum(equity, filters.equityMax);
  });
}
