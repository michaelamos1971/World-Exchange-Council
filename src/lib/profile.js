export const toEditableProfile = (row = {}, user = {}) => ({
  id: row.id || user.id || '',
  email: user.email || row.email || '',
  fullName: row.full_name || row.fullName || user.email?.split('@')[0] || 'Council member',
  addressLine1: row.address_line_1 || row.addressLine1 || '',
  addressLine2: row.address_line_2 || row.addressLine2 || '',
  city: row.city || '',
  state: row.state || '',
  postalCode: row.postal_code || row.postalCode || '',
  officePhone: row.office_phone || row.officePhone || '',
  mobilePhone: row.mobile_phone || row.mobilePhone || '',
  website: row.website || '',
});

export const isProfileComplete = (profile) => Boolean(profile.fullName?.trim());

export const profileUpdatePayload = (values) => ({
  full_name: values.fullName.trim(),
  address_line_1: values.addressLine1?.trim() || null,
  address_line_2: values.addressLine2?.trim() || null,
  city: values.city?.trim() || null,
  state: values.state?.trim().toUpperCase() || null,
  postal_code: values.postalCode?.trim() || null,
  office_phone: values.officePhone?.trim() || null,
  mobile_phone: values.mobilePhone?.trim() || null,
  website: values.website?.trim() || null,
  updated_at: new Date().toISOString(),
});
