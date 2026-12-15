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

export function removeZanderTable(board, tableId) {
  const remaining = board.filter((entry) => entry.id !== tableId);
  if (remaining.length === board.length) return board;
  const renumbered = new Map(remaining.map((entry, index) => [entry.id, String(index + 1)]));
  const unique = (values) => [...new Set(values)];
  const relabel = (values, self) => unique(values.map((id) => renumbered.get(id)).filter((id) => id && id !== self));
  const pad = (values) => [...values, ...Array(Math.max(0, 4 - values.length)).fill('')];

  return remaining.map((entry) => {
    const id = renumbered.get(entry.id);
    const incoming = relabel(entry.in, id);
    const outgoing = relabel(entry.out, id);
    return {
      ...entry, id,
      in: pad(id === '1' ? unique([...incoming, ...Array.from(renumbered.values()).slice(1)]) : incoming),
      out: pad(id === '1' ? outgoing : unique(['1', ...outgoing])),
    };
  });
}
