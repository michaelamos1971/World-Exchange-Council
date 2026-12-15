import { supabase } from './supabase';
import { expandEventOccurrences, recurrenceLabel } from './recurrence';
import { profileUpdatePayload, toEditableProfile } from './profile';
import { isActiveEventRegistration, uniqueSelectedPropertyIds } from './registration';

export const toProperty = (row) => ({
  id: row.id,
  ownerId: row.owner_id,
  ownerName: row.owner?.full_name || '',
  title: row.title,
  description: row.description || '',
  motivation: row.motivation ? Number(row.motivation) : null,
  controlType: row.control_type || '',
  type: row.subtype || row.category,
  addressLine1: row.address_line_1,
  address: [row.address_line_1, row.city, row.state].filter(Boolean).join(', '),
  city: row.city || '',
  state: row.state || '',
  postalCode: row.postal_code || '',
  websiteUrl: row.website_url || null,
  value: Number(row.market_value),
  debt: Number(row.debt),
  noi: Number(row.noi || 0),
  rent: Number(row.rent_amount || 0),
  rentPeriod: row.rent_period || 'monthly',
  squareFeet: row.square_feet ? Number(row.square_feet) : null,
  acreage: row.acreage ? Number(row.acreage) : null,
  bedrooms: row.bedroom_count ? Number(row.bedroom_count) : null,
  bathrooms: row.bathroom_count ? Number(row.bathroom_count) : null,
  loadingBayDoors: row.loading_bay_door_count || null,
  rollUpDoors: row.roll_up_door_count || null,
  tenantCount: row.tenant_count || null,
  size: row.square_feet ? `${Number(row.square_feet).toLocaleString()} sq ft` : row.acreage ? `${row.acreage} acres` : row.unit_count ? `${row.unit_count} doors` : '—',
  zoning: row.zoning || '—',
  status: row.status === 'available' ? 'Available' : row.status === 'inactive' ? 'Inactive' : 'Draft',
});

export const toEvent = (row) => ({
  id: row.id,
  kind: row.kind === 'meeting' ? 'Meeting' : 'Event',
  title: row.title,
  description: row.description || '',
  date: new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(row.starts_at)),
  time: row.time_tba ? 'Time TBA' : new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(row.starts_at)),
  location: row.city === 'Virtual' ? 'Online · North America' : [row.address_line_1, row.city, row.state].filter(Boolean).join(', '),
  price: Number(row.cost),
  capacity: row.capacity,
  registered: row.registration_count || 0,
  status: row.status === 'completed' ? 'Completed' : row.status === 'cancelled' ? 'Cancelled' : 'Open',
  contact: row.contact_name,
  phone: row.contact_phone,
  contactEmail: row.contact_email || '',
  sourceName: row.source_name || '',
  sourceUrl: row.source_url || '',
  isExternal: Boolean(row.is_external),
  recurrenceSeriesId: row.recurrence_series_id || null,
  recurrenceLabel: recurrenceLabel(row.recurrence_frequency, row.recurrence_day_of_week, row.recurrence_week_of_month, row.recurrence_ends_on),
  registrationStatus: row.user_registration?.status || null,
  participantNumber: row.user_registration?.participant_number || null,
  isRegistered: isActiveEventRegistration(row.user_registration?.status),
  raw: row,
});

export async function loadWorkspace(userId) {
  const [profileResult, roleResult, propertyResult, eventResult, registrationResult, eventPropertyResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', userId).maybeSingle(),
    supabase.from('properties').select('*, owner:profiles!properties_owner_id_fkey(full_name)').order('created_at', { ascending: false }),
    supabase.from('events').select('*').order('starts_at', { ascending: true }),
    supabase.from('event_registrations').select('*').eq('user_id', userId),
    supabase.from('event_properties').select('event_id, property_id, registration:event_registrations!event_properties_registration_id_fkey!inner(user_id)').eq('registration.user_id', userId),
  ]);

  const error = [profileResult, roleResult, propertyResult, eventResult, registrationResult, eventPropertyResult].find((result) => result.error)?.error;
  if (error) throw error;

  const registrationsByEvent = Object.fromEntries((registrationResult.data || []).map((registration) => [registration.event_id, registration]));
  const selectedPropertiesByEvent = (eventPropertyResult.data || []).reduce((selected, eventProperty) => {
    selected[eventProperty.event_id] = [...(selected[eventProperty.event_id] || []), eventProperty.property_id];
    return selected;
  }, {});

  return {
    profile: profileResult.data,
    role: roleResult.data?.role || 'member',
    properties: (propertyResult.data || []).map(toProperty),
    events: (eventResult.data || []).map((event) => ({ ...toEvent({ ...event, user_registration: registrationsByEvent[event.id] || null, registration_count: isActiveEventRegistration(registrationsByEvent[event.id]?.status) ? 1 : 0 }), selectedPropertyIds: selectedPropertiesByEvent[event.id] || [] })),
    registrations: registrationResult.data || [],
  };
}

export async function loadUsers() {
  const { data, error } = await supabase.rpc('admin_list_users');
  if (error) throw error;
  return (data || []).map((user) => ({
    id: user.user_id,
    email: user.email,
    fullName: user.full_name,
    addressLine1: user.address_line_1 || '',
    addressLine2: user.address_line_2 || '',
    city: user.city || '',
    state: user.state || '',
    postalCode: user.postal_code || '',
    officePhone: user.office_phone || '',
    mobilePhone: user.mobile_phone || '',
    website: user.website || '',
    isActive: user.is_active,
    role: user.role || 'member',
    createdAt: user.created_at,
  }));
}

export async function updateUserProfile(userId, values) {
  const { error: profileError } = await supabase.from('profiles').update({
    full_name: values.fullName,
    address_line_1: values.addressLine1 || null,
    address_line_2: values.addressLine2 || null,
    city: values.city || null,
    state: values.state || null,
    postal_code: values.postalCode || null,
    office_phone: values.officePhone || null,
    mobile_phone: values.mobilePhone || null,
    website: values.website || null,
    is_active: values.isActive,
  }).eq('id', userId);
  if (profileError) throw profileError;

  const { error: roleError } = await supabase.from('user_roles').upsert({ user_id: userId, role: values.role }, { onConflict: 'user_id' });
  if (roleError) throw roleError;
  return { ...values, id: userId };
}

export async function updateOwnProfile(userId, values) {
  const { data, error } = await supabase
    .from('profiles')
    .update(profileUpdatePayload(values))
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw error;
  return toEditableProfile(data, { id: userId, email: values.email });
}

export async function loadOfferMembers() {
  const { data, error } = await supabase.rpc('offer_member_directory');
  if (error) throw error;
  return (data || []).map((member) => ({ id: member.user_id, name: member.full_name }));
}

export async function loadMemberProperties(userId) {
  const { data, error } = await supabase.rpc('offer_properties_for_member', { p_owner_id: userId });
  if (error) throw error;
  return (data || []).map((property) => ({
    id: property.property_id,
    title: property.title,
    type: property.subtype,
    value: Number(property.market_value),
    debt: Number(property.debt),
  }));
}

export async function createExchangeProposal(_userId, values) {
  const { data, error } = await supabase.rpc('create_property_exchange_offer', {
    p_recipient_id: values.recipientId,
    p_offered_property_id: values.offeredPropertyId,
    p_requested_property_id: values.requestedPropertyId,
    p_ours_notes: values.oursNotes || null,
    p_theirs_notes: values.theirsNotes || null,
  });
  if (error) throw error;
  return data;
}

const offerStatus = {
  proposed: 'Awaiting response', countered: 'Countered', accepted: 'Accepted', declined: 'Declined', withdrawn: 'Withdrawn',
};

const toOfferAsset = (asset) => ({
  id: asset.id, kind: asset.kind, key: asset.kind + ':' + asset.id,
  ownerId: asset.owner_id, ownerName: asset.owner_name, title: asset.label, option: asset.label,
  value: asset.value, debt: asset.debt,
});

const offerHistory = (row) => ({
  id: row.id,
  revision: row.offer_revision,
  recipientId: row.recipient_id,
  createdAt: row.created_at,
  oursNotes: row.ours_notes || '',
  theirsNotes: row.theirs_notes || '',
  status: offerStatus[row.status] || row.status,
  boot: row.proposed_boot,
  visible: '2 parties + admin',
});

const toEventAssetOffer = (row) => ({
  ...offerHistory(row),
  eventId: row.event_id,
  creatorId: row.created_by,
  from: row.offered_asset.owner_name,
  to: row.requested_asset.owner_name,
  offered: row.offered_asset.label,
  requested: row.requested_asset.label,
  offeredAsset: toOfferAsset(row.offered_asset),
  requestedAsset: toOfferAsset(row.requested_asset),
});

export const toPropertyExchangeOffer = (row) => ({
  ...offerHistory(row),
  creatorId: row.initiated_by,
  from: row.from_name,
  to: row.to_name,
  offered: row.offered_title,
  requested: row.requested_title,
  offeredAsset: { id: row.offered_property_id, title: row.offered_title, value: row.ours_value, debt: row.ours_debt },
  requestedAsset: { id: row.requested_property_id, title: row.requested_title, value: row.theirs_value, debt: row.theirs_debt },
});

export async function loadPropertyExchangeOffers() {
  return (await loadAllRows(() => supabase.rpc('list_property_exchange_offers'))).map(toPropertyExchangeOffer);
}

export async function updateExchangeOffer(offer, offered, requested, recipientId, notes) {
  const terms = {
    p_offer_id: offer.id,
    p_revision: offer.revision,
    p_offered_kind: offered.kind || 'property',
    p_offered_id: offered.id,
    p_requested_kind: requested.kind || 'property',
    p_requested_id: requested.id,
    p_ours_notes: notes.get('oursNotes'),
    p_theirs_notes: notes.get('theirsNotes'),
  };
  const { error } = offer.eventId
    ? await supabase.rpc('edit_worksheet_exchange_offer', terms)
    : await supabase.rpc('edit_exchange_offer', { ...terms, p_event_offer: false, p_recipient_id: recipientId || null });
  if (error?.code === 'PGRST202') throw new Error(offer.eventId
    ? 'Run the worksheet exchange offers SQL (0035) in Supabase first.'
    : 'Run the exchange offer management SQL (0034) in Supabase first.');
  if (error) throw error;
}

export async function createEventAssetOffer(eventId, offered, requested, notes) {
  const { data, error } = await supabase.rpc('create_event_asset_exchange_offer', {
    p_event_id: eventId,
    p_offered_kind: offered.kind,
    p_offered_id: offered.id,
    p_requested_kind: requested.kind,
    p_requested_id: requested.id,
    p_ours_notes: notes.get('oursNotes'),
    p_theirs_notes: notes.get('theirsNotes'),
  });
  if (error?.code === 'PGRST202') throw new Error('Run the event asset exchange offers SQL (0033) in Supabase first.');
  if (error) throw error;
  return toEventAssetOffer(data);
}

export async function loadEventAssetOffers(eventId) {
  const rows = await loadAllRows(() => {
    const query = supabase.from('event_asset_exchange_offers').select('id, offer_revision, event_id, created_by, recipient_id, offered_asset, requested_asset, proposed_boot, status, created_at, ours_notes, theirs_notes')
      .order('created_at').order('id');
    return eventId ? query.eq('event_id', eventId) : query;
  });
  return rows.map(toEventAssetOffer);
}

export async function acceptExchangeOffer(offer) {
  const table = offer.eventId ? 'event_asset_exchange_offers' : 'property_exchange_offers';
  const { data, error } = await supabase.from(table).update({ status: 'accepted' })
    .eq('id', offer.id).eq('offer_revision', offer.revision).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('This offer changed or is no longer available to accept.');
}

export async function createProperty(userId, values) {
  const { data, error } = await supabase.from('properties').insert({
    owner_id: userId,
    title: values.title,
    category: values.category,
    subtype: values.subtype,
    market_value: values.value,
    debt: values.debt,
    noi: values.noi || null,
    rent_amount: values.rent || null,
    rent_period: values.rentPeriod || 'monthly',
    square_feet: values.squareFeet || null,
    acreage: values.acreage || null,
    bedroom_count: values.bedrooms || null,
    bathroom_count: values.bathrooms || null,
    unit_count: values.unitCount || null,
    loading_bay_door_count: values.loadingBayDoors || null,
    roll_up_door_count: values.rollUpDoors || null,
    tenant_count: values.tenantCount || null,
    description: values.description || null,
    motivation: values.motivation,
    control_type: values.controlType,
    address_line_1: values.address,
    website_url: values.websiteUrl || null,
    city: values.city,
    state: values.state,
    postal_code: values.postalCode,
    zoning: values.zoning || null,
    status: 'draft',
  }).select('*, owner:profiles!properties_owner_id_fkey(full_name)').single();
  if (error) throw error;
  return toProperty(data);
}

export async function updateProperty(propertyId, values) {
  const { data, error } = await supabase.from('properties').update({
    title: values.title,
    category: values.category,
    subtype: values.subtype,
    market_value: values.value,
    debt: values.debt,
    noi: values.noi || null,
    rent_amount: values.rent || null,
    rent_period: values.rentPeriod || 'monthly',
    square_feet: values.squareFeet || null,
    acreage: values.acreage || null,
    bedroom_count: values.bedrooms || null,
    bathroom_count: values.bathrooms || null,
    loading_bay_door_count: values.loadingBayDoors || null,
    roll_up_door_count: values.rollUpDoors || null,
    tenant_count: values.tenantCount || null,
    description: values.description || null,
    motivation: values.motivation,
    control_type: values.controlType,
    address_line_1: values.address,
    website_url: values.websiteUrl || null,
    zoning: values.zoning || null,
  }).eq('id', propertyId).select('*, owner:profiles!properties_owner_id_fkey(full_name)').single();
  if (error) throw error;
  return toProperty(data);
}

export async function createEvent(userId, values) {
  const occurrences = expandEventOccurrences(values);
  const recurrenceFrequency = values.recurrenceFrequency === 'none' ? null : values.recurrenceFrequency;
  const recurrenceSeriesId = recurrenceFrequency ? crypto.randomUUID() : null;
  const rows = occurrences.map((occurrence, index) => ({
    kind: values.kind,
    title: values.title,
    description: values.description || null,
    starts_at: occurrence.startsAt,
    ends_at: occurrence.endsAt,
    address_line_1: values.address,
    city: values.city,
    state: values.state,
    postal_code: values.postalCode,
    cost: values.cost,
    capacity: values.capacity,
    contact_name: values.contactName,
    contact_phone: values.contactPhone,
    contact_email: values.contactEmail,
    status: 'published',
    created_by: userId,
    recurrence_series_id: recurrenceSeriesId,
    recurrence_frequency: recurrenceFrequency,
    recurrence_day_of_week: recurrenceFrequency ? Number(values.recurrenceDayOfWeek) : null,
    recurrence_week_of_month: recurrenceFrequency === 'monthly' ? Number(values.recurrenceWeekOfMonth) : null,
    recurrence_ends_on: recurrenceFrequency ? values.recurrenceEndsOn : null,
    recurrence_sequence: recurrenceFrequency ? index + 1 : null,
  }));
  const { data, error } = await supabase.from('events').insert(rows).select('*');
  if (error) throw error;
  const { error: boardError } = await supabase.from('zander_boards').insert(data.map((event) => ({ event_id: event.id, created_by: userId })));
  if (boardError) throw boardError;
  return data.map(toEvent);
}

export async function createRegistration(userId, event, selectedPropertyIds = []) {
  const { data: existing, error: existingError } = await supabase.from('event_registrations').select('*').eq('event_id', event.id).eq('user_id', userId).maybeSingle();
  if (existingError) throw existingError;
  const { data, error } = await supabase.rpc('register_for_event', {
    target_event: event.id,
    selected_property_ids: uniqueSelectedPropertyIds(selectedPropertyIds),
  });
  if (error) throw error;
  return {
    ...data,
    alreadyRegistered: isActiveEventRegistration(existing?.status),
    restored: existing?.status === 'cancelled',
  };
}

export async function cancelRegistration(userId, eventId) {
  const { data, error } = await supabase.from('event_registrations').update({
    status: 'cancelled',
    cancelled_at: new Date().toISOString(),
  }).eq('event_id', eventId).eq('user_id', userId).select('*').single();
  if (error) throw error;
  return data;
}

const toCashPaperEntry = (row) => ({
  id: String(row.id),
  eventId: row.event_id,
  userId: row.user_id,
  name: row.name_snapshot || 'Council member',
  amount: Number(row.amount),
  instrument: row.instrument,
  notes: row.notes || '',
});

async function loadAllRows(queryPage) {
  const rows = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await queryPage().range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) return rows;
  }
}

export async function loadCashPaperEntries(eventId) {
  const data = await loadAllRows(() => supabase
    .from('cash_paper_entries')
    .select('id, event_id, user_id, name_snapshot, amount, instrument, notes')
    .eq('event_id', eventId)
    .order('id', { ascending: true }));
  return data.map(toCashPaperEntry);
}

export async function createCashPaperEntry(adminUserId, eventId, values) {
  const { data, error } = await supabase.from('cash_paper_entries').insert({
    event_id: eventId,
    user_id: values.userId,
    name_snapshot: values.name,
    amount: Number(values.amount),
    instrument: values.instrument,
    notes: values.notes?.trim() || null,
    created_by: adminUserId,
  }).select('id, event_id, user_id, name_snapshot, amount, instrument, notes').single();
  if (error) throw error;
  return toCashPaperEntry(data);
}

export async function updateCashPaperEntry(entryId, values) {
  const { data, error } = await supabase.from('cash_paper_entries').update({
    user_id: values.userId,
    name_snapshot: values.name,
    amount: Number(values.amount),
    instrument: values.instrument,
    notes: values.notes?.trim() || null,
  }).eq('id', entryId).select('id, event_id, user_id, name_snapshot, amount, instrument, notes').single();
  if (error) throw error;
  return toCashPaperEntry(data);
}

const toPersonalPropertyServiceEntry = (row) => ({
  id: String(row.id),
  eventId: row.event_id,
  userId: row.user_id,
  name: row.name_snapshot || 'Council member',
  value: Number(row.value),
  resourceType: row.resource_type,
  notes: row.notes || '',
});

const personalPropertyServiceSelect = 'id, event_id, user_id, name_snapshot, value, resource_type, notes';

export async function loadPersonalPropertyServiceEntries(eventId) {
  const data = await loadAllRows(() => supabase
    .from('personal_property_service_entries')
    .select(personalPropertyServiceSelect)
    .eq('event_id', eventId)
    .order('id', { ascending: true }));
  return data.map(toPersonalPropertyServiceEntry);
}

export async function createPersonalPropertyServiceEntry(adminUserId, eventId, values) {
  const { data, error } = await supabase.from('personal_property_service_entries').insert({
    event_id: eventId,
    user_id: values.userId,
    name_snapshot: values.name,
    value: Number(values.value),
    resource_type: values.resourceType,
    notes: values.notes?.trim() || null,
    created_by: adminUserId,
  }).select(personalPropertyServiceSelect).single();
  if (error) throw error;
  return toPersonalPropertyServiceEntry(data);
}

export async function updatePersonalPropertyServiceEntry(entryId, values) {
  const { data, error } = await supabase.from('personal_property_service_entries').update({
    user_id: values.userId,
    name_snapshot: values.name,
    value: Number(values.value),
    resource_type: values.resourceType,
    notes: values.notes?.trim() || null,
  }).eq('id', entryId).select(personalPropertyServiceSelect).single();
  if (error) throw error;
  return toPersonalPropertyServiceEntry(data);
}

const toHaveWantEntry = (row) => ({
  id: String(row.id),
  eventId: row.event_id,
  userId: row.user_id,
  name: row.name_snapshot || 'Council member',
  description: row.description,
  entryType: row.entry_type,
  notes: row.notes || '',
});

const haveWantSelect = 'id, event_id, user_id, name_snapshot, description, entry_type, notes';

export async function loadHaveWantEntries(eventId) {
  const data = await loadAllRows(() => supabase
    .from('have_want_entries')
    .select(haveWantSelect)
    .eq('event_id', eventId)
    .order('id', { ascending: true }));
  return data.map(toHaveWantEntry);
}

export async function loadEventOfferProperties(eventId, role, userId) {
  if (role === 'member') {
    const properties = await loadEventBoardProperties(eventId);
    // The event roster returns an owner name to a member only for their own properties.
    return properties.map((property) => ({ ...property, ownerId: property.ownerName ? userId : undefined }));
  }
  const rows = await loadAllRows(() => supabase.from('event_properties')
    .select('id, display_code, property:properties!event_properties_property_id_fkey!inner(id, owner_id, title, market_value, debt, owner:profiles!properties_owner_id_fkey(full_name))')
    .eq('event_id', eventId)
    .is('removed_at', null)
    .order('display_code')
    .order('id'));
  return rows.map(({ display_code, property }) => ({
    id: property.id,
    eventDisplayCode: display_code,
    ownerId: property.owner_id,
    ownerName: property.owner?.full_name,
    title: property.title,
    value: Number(property.market_value),
    debt: Number(property.debt),
  }));
}

export async function createHaveWantEntry(adminUserId, eventId, values) {
  const { data, error } = await supabase.from('have_want_entries').insert({
    event_id: eventId,
    user_id: values.userId,
    name_snapshot: values.name,
    description: values.description.trim(),
    entry_type: values.entryType,
    notes: values.notes?.trim() || null,
    created_by: adminUserId,
  }).select(haveWantSelect).single();
  if (error) throw error;
  return toHaveWantEntry(data);
}

export async function updateHaveWantEntry(entryId, values) {
  const { data, error } = await supabase.from('have_want_entries').update({
    user_id: values.userId,
    name_snapshot: values.name,
    description: values.description.trim(),
    entry_type: values.entryType,
    notes: values.notes?.trim() || null,
    updated_at: new Date().toISOString(),
  }).eq('id', entryId).select(haveWantSelect).single();
  if (error) throw error;
  return toHaveWantEntry(data);
}

export async function loadEventBoardProperties(eventId) {
  try {
    const rows = await loadAllRows(() => supabase.rpc('get_zander_event_properties', { p_event_id: eventId })
      .order('display_code').order('event_property_id'));
    return rows.map((row) => ({
      id: row.property_id,
      eventPropertyId: row.event_property_id,
      eventDisplayCode: row.display_code,
      title: row.title,
      value: row.market_value,
      debt: row.debt,
      ownerName: row.owner_name || '',
    }));
  } catch (error) {
    if (error?.code === 'PGRST202') throw new Error('Run the current Zander property details SQL in Supabase first.');
    throw error;
  }
}

const zanderBoardFields = 'id, board_name, version, workflow_phase, board_data, match_data';
const toZanderBoard = (row) => ({
  id: row.id,
  name: row.board_name,
  version: row.version,
  phase: row.workflow_phase || 'adding',
  board: Array.isArray(row.board_data) ? row.board_data : [],
  matches: Array.isArray(row.match_data) ? row.match_data : [],
});

export async function loadZanderBoards(eventId) {
  const { data, error } = await supabase.from('zander_boards')
    .select(zanderBoardFields).eq('event_id', eventId)
    .order('created_at').order('id');
  if (error?.code === '42703') throw new Error('Run the multiple Zander boards SQL in Supabase first.');
  if (error) throw error;
  return data.map(toZanderBoard);
}

export async function saveZanderBoard(adminUserId, eventId, record) {
  const { id, version, name, board, phase, matches } = record;
  const values = {
    board_name: name,
    status: phase === 'locked' ? 'locked' : 'draft',
    workflow_phase: phase,
    board_data: board,
    match_data: matches,
    locked_at: phase === 'locked' ? new Date().toISOString() : null,
    locked_by: phase === 'locked' ? adminUserId : null,
    updated_at: new Date().toISOString(),
  };
  const table = supabase.from('zander_boards');
  const query = id
    ? table.update({ ...values, version: version + 1 }).eq('id', id).eq('event_id', eventId).eq('version', version)
    : table.insert({ ...values, event_id: eventId, created_by: adminUserId });
  const { data, error } = await query.select(zanderBoardFields).maybeSingle();
  if (error?.code === '23505') throw new Error('A board with that name already exists for this event.');
  if (error) throw error;
  if (!data) throw new Error('This board changed since you opened it. Reopen the event or board before saving.');
  return toZanderBoard(data);
}

export async function createUser(values) {
  const { data, error } = await supabase.rpc('admin_create_user', {
    p_full_name: values.fullName,
    p_email: values.email,
    p_password: values.password,
    p_role: values.role,
    p_mobile_phone: values.mobilePhone,
  });
  if (error) {
    if (['22023', '23505', '42501'].includes(error.code)) throw new Error(error.message);
    if (error.code === 'PGRST202') throw new Error('User creation is not configured. Run the admin user creation SQL in Supabase.');
    throw new Error('Unable to create this user. Refresh User maintenance before trying again.');
  }
  return data;
}

export async function deleteUser(userId) {
  const { error } = await supabase.rpc('admin_delete_user', { p_user_id: userId });
  if (!error) return;

  if (['22023', '23503', '42501', 'P0002'].includes(error.code)) throw new Error(error.message);
  if (error.code === 'PGRST202') throw new Error('User deletion is not configured. Run the admin user deletion SQL in Supabase.');
  throw new Error('Unable to delete this user. Refresh User maintenance before trying again.');
}

export async function loadPropertyEventIds(propertyId) {
  const { data, error } = await supabase
    .from('event_properties')
    .select('event_id')
    .eq('property_id', propertyId);
  if (error) throw error;
  return data.map((row) => row.event_id);
}

export async function registerPropertyForEvent(propertyId, eventId) {
  const { error } = await supabase.rpc('register_property_for_event', {
    p_property_id: propertyId,
    p_event_id: eventId,
  });
  if (error?.code === 'PGRST202') throw new Error('Run the property event registration SQL in Supabase first.');
  if (error) throw error;
}

export async function loadEventPropertyRoster(eventId) {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from('event_properties')
      .select('property_id, display_code')
      .eq('event_id', eventId)
      .is('removed_at', null)
      .order('property_id', { ascending: true })
      .range(offset, offset + 499);
    if (error?.code === '42703') throw new Error('Run the admin event properties SQL in Supabase first.');
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

export async function loadEventPropertyIds(eventId) {
  return (await loadEventPropertyRoster(eventId)).map((row) => row.property_id);
}

export async function removeEventProperties(eventId, propertyId) {
  const { data, error } = await supabase.rpc('admin_remove_event_properties', {
    p_event_id: eventId,
    p_property_id: propertyId ?? null,
    p_remove_all: propertyId == null,
  });
  if (error?.code === 'PGRST202') throw new Error('Run the admin event properties SQL in Supabase first.');
  if (error) throw error;
  return data;
}

async function deleteBoardEntry(table, eventId, entryId) {
  const { data, error } = await supabase.from(table).delete()
    .eq('event_id', eventId).eq('id', entryId).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('This entry could not be removed. Refresh the list and try again.');
}

export const deleteCashPaperEntry = (eventId, entryId) =>
  deleteBoardEntry('cash_paper_entries', eventId, entryId);

export const deleteHaveWantEntry = (eventId, entryId) =>
  deleteBoardEntry('have_want_entries', eventId, entryId);

export const deletePersonalPropertyServiceEntry = (eventId, entryId) =>
  deleteBoardEntry('personal_property_service_entries', eventId, entryId);

export async function loadEventAttendeeEmails(eventId) {
  const { data, error } = await supabase.rpc('admin_event_attendee_emails', { p_event_id: eventId });
  if (error?.code === 'PGRST202') throw new Error('Run the attendee email SQL in Supabase first.');
  if (error) throw error;
  return (data || []).filter((email) => /^[^\s<>;,]+@[^\s<>;,]+$/.test(email));
}

export async function importPdfProperty({ id, property, ownerId, newMember, eventId }) {
  const { data, error } = await supabase.rpc('admin_import_pdf_property', {
    p_import_id: id,
    p_property: property,
    p_owner_id: ownerId || null,
    p_new_member: newMember || null,
    p_event_id: eventId || null,
  });
  if (error?.code === 'PGRST202') throw new Error('Run the property PDF import SQL in Supabase first.');
  if (error) throw error;
  return toProperty(data);
}

export async function loadPropertyContact(propertyId) {
  const { data, error } = await supabase.rpc('get_property_contact', { p_property_id: propertyId });
  if (error?.code === 'PGRST202') throw new Error('Run the property contacts SQL in Supabase first.');
  if (error) throw error;
  return data;
}

export async function savePropertyListingContact(propertyId, contact) {
  const { error } = await supabase.rpc('save_property_listing_contact', {
    p_property_id: propertyId,
    p_name: contact.listingName,
    p_email: contact.listingEmail,
    p_phone: contact.listingPhone,
  });
  if (error) throw error;
}

const rosterCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const toEventOperationsRow = (row) => ({
  id: row.id,
  userId: row.user_id,
  number: row.participant_number,
  name: row.profile?.full_name || 'Council member',
  propertyCodes: [...(row.properties || [])].sort((a, b) => a.property_sequence - b.property_sequence).map((item) => item.display_code),
  statusKey: row.status,
  status: ({ pending_payment: 'Pending payment', registered: 'Registered', attended: 'Attended', cancelled: 'Cancelled', no_show: 'No show' })[row.status] || row.status,
  payment: rosterCurrency.format(Number(row.amount_paid || 0)),
});

export async function loadEventOperationsRoster(eventId) {
  const { data, error } = await supabase.from('event_registrations')
    .select('id, user_id, participant_number, status, amount_paid, profile:profiles!event_registrations_user_id_fkey(full_name), properties:event_properties!event_properties_registration_id_fkey(display_code, property_sequence)')
    .eq('event_id', eventId)
    .order('participant_number');
  if (error) throw error;
  return data.map(toEventOperationsRow);
}

export async function adminRegisterEventMember(eventId, userId) {
  const { data, error } = await supabase.rpc('admin_register_event_member', { p_event_id: eventId, p_user_id: userId });
  if (error?.code === 'PGRST202') throw new Error('Run the admin event registration SQL in Supabase first.');
  if (error) throw error;
  return { ...data, registration: toEventOperationsRow(data.registration) };
}

export async function setEventMemberNumber(eventId, registrationId, number) {
  const { data, error } = await supabase.rpc('admin_set_event_member_number', {
    p_event_id: eventId,
    p_registration_id: registrationId,
    p_number: number,
  });
  if (error?.code === 'PGRST202') throw new Error('Run the event property numbers SQL in Supabase first.');
  if (error) throw error;
  return data || [];
}
