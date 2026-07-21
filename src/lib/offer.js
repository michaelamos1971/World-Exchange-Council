export function calculateOfferComparison(ours, theirs) {
  const oursEquity = ours ? Number(ours.value) - Number(ours.debt) : 0;
  const theirsEquity = theirs ? Number(theirs.value) - Number(theirs.debt) : 0;
  const boot = ours && theirs ? Math.abs(oursEquity - theirsEquity) : 0;
  return {
    oursEquity,
    theirsEquity,
    boot,
    oursBoot: ours && theirs && oursEquity < theirsEquity ? boot : 0,
    theirsBoot: ours && theirs && theirsEquity < oursEquity ? boot : 0,
  };
}

export function getOfferableProperties(properties, userId, live) {
  if (!live) return properties;
  return properties.filter((property) => property.ownerId === userId);
}
