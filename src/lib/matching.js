export function findCycles(entries, maximumLength = 4) {
  const validIds = new Set(entries.map((entry) => entry.id));
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
  const edges = new Map(entries.map((entry) => [entry.id, entry.out
    .map((id) => String(id).trim())
    .filter((id) => {
      if (!validIds.has(id)) return false;
      const target = entriesById.get(id);
      if (!Array.isArray(target?.in)) return true;
      return target.in.map((sourceId) => String(sourceId).trim()).includes(entry.id);
    })]));
  const found = new Map();

  for (const start of edges.keys()) {
    const walk = (current, path) => {
      if (path.length > maximumLength) return;
      for (const next of edges.get(current) || []) {
        if (next === start && path.length >= 2) {
          const cycle = [...path];
          const canonicalKey = [...cycle].sort().join('|');
          if (!found.has(canonicalKey)) found.set(canonicalKey, cycle);
        } else if (!path.includes(next) && path.length < maximumLength) {
          walk(next, [...path, next]);
        }
      }
    };
    walk(start, [start]);
  }

  return [...found.values()].sort((a, b) => a.length - b.length);
}
