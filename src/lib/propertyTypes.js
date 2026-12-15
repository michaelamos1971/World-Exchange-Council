export const propertyTypes = [
  'Commercial', 'Apartments', 'Multifamily 2–4 units', 'Mobile Home Park', 'Hotel', 'Resort',
  'Residential', 'Residential · SFH', 'Residential · Townhome', 'Residential · Condo', 'Residential Duplex',
  'Mobile Home', 'Land · Residential', 'Land · Commercial', 'Land · Unrestricted',
];

export function propertyCategory(type) {
  if (type.startsWith('Land')) return 'Land';
  if (type.startsWith('Residential') || type.startsWith('Multifamily') ||
      type === 'Apartments' || type === 'Mobile Home') return 'Residential';
  return 'Commercial';
}
