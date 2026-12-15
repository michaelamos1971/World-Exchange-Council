export function calculateOfferComparison(ours, theirs) {
  const equity = (asset) => asset?.value == null || asset.debt == null
    ? null : Number(asset.value) - Number(asset.debt);
  const oursEquity = equity(ours);
  const theirsEquity = equity(theirs);
  const hasValues = oursEquity !== null && theirsEquity !== null;
  const boot = hasValues ? Math.abs(oursEquity - theirsEquity) : null;
  return {
    oursEquity,
    theirsEquity,
    boot,
    oursBoot: hasValues ? (oursEquity < theirsEquity ? boot : 0) : null,
    theirsBoot: hasValues ? (theirsEquity < oursEquity ? boot : 0) : null,
  };
}

export function getOfferableProperties(properties, userId, live) {
  if (!live) return properties;
  return properties.filter((property) => property.ownerId === userId);
}

export function canManageOffer(offer, accountId, role) {
  return Boolean(accountId && (role === 'admin' || offer.creatorId === accountId));
}

export function eventOfferGroupsForSide(groups, userId, role, offered) {
  if (role === 'admin') return groups;
  return groups.map((group) => ({
    ...group,
    assets: group.assets.filter((asset) => (asset.ownerId === userId) === offered),
  }));
}
