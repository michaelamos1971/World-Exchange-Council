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

export function updateZanderRelationship(board, entryId, direction, index, rawValue) {
  const source = board.find((entry) => entry.id === entryId);
  if (!source || !['in', 'out'].includes(direction)) return board;
  const requiredOutToFirst = direction === 'out' && index === 0 && entryId !== '1';
  const value = requiredOutToFirst ? '1' : String(rawValue || '').replace(/\D/g, '');

  const previousValue = source[direction][index] || '';
  const updatedBoard = board.map((entry) => {
    if (entry.id !== entryId) return entry;
    const values = [...entry[direction]];
    values[index] = value;
    if (index === values.length - 1 && value) values.push('');
    return { ...entry, [direction]: values };
  });

  if (direction !== 'out' || previousValue === value) return updatedBoard;
  const updatedSource = updatedBoard.find((entry) => entry.id === entryId);

  return updatedBoard.map((entry) => {
    let incoming = [...entry.in];
    let changed = false;

    if (previousValue && previousValue !== value && entry.id === previousValue && !updatedSource.out.includes(previousValue)) {
      incoming = incoming.map((incomingId) => incomingId === entryId ? '' : incomingId);
      changed = true;
    }

    if (value && entry.id === value && !incoming.includes(entryId)) {
      const availableIndex = incoming.findIndex((incomingId) => !String(incomingId).trim());
      if (availableIndex === -1) incoming.push(entryId);
      else incoming[availableIndex] = entryId;
      changed = true;
    }

    return changed ? { ...entry, in: incoming } : entry;
  });
}

export function removeZanderSelfReference(board, entryId, direction, index) {
  const entry = board.find((item) => item.id === entryId);
  if (!entry || entry[direction]?.[index] !== entryId) return board;
  return updateZanderRelationship(board, entryId, direction, index, '');
}
