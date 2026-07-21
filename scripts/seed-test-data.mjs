import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

export const TEST_PASSWORD = 'WecTest!2026';
export const PROPERTY_TYPES = [
  'Commercial',
  'Apartments',
  'Multifamily 2–4 units',
  'Residential',
  'Residential · SFH',
  'Residential · Townhome',
  'Residential · Condo',
  'Land · Residential',
  'Land · Commercial',
  'Land · Unrestricted',
];

export const CONTROL_TYPES = ['owner', 'listed', 'option', 'proposed_exchange', 'no_control'];

const propertyCounts = [1, 2, 3, 4, 5, 1, 2, 3, 4, 5];
const firstNames = ['Amelia', 'Benjamin', 'Camila', 'Daniel', 'Elena', 'Franklin', 'Grace', 'Henry', 'Isabella', 'Jackson'];
const lastNames = ['Bennett', 'Carter', 'Diaz', 'Edwards', 'Foster', 'Grant', 'Hughes', 'Irwin', 'James', 'King'];

export const TEST_USERS = firstNames.map((firstName, index) => ({
  email: `wec.test${index + 1}@example.com`,
  full_name: `${firstName} ${lastNames[index]}`,
  address_line_1: `${110 + index * 17} Council Way`,
  address_line_2: `Suite ${100 + index}`,
  city: index % 2 ? 'Greenville' : 'Anderson',
  state: 'SC',
  postal_code: index % 2 ? '29601' : '29621',
  office_phone: `(864) 555-${String(2100 + index).padStart(4, '0')}`,
  mobile_phone: `(864) 555-${String(3100 + index).padStart(4, '0')}`,
  website: `https://members.example.com/test-${index + 1}`,
  is_active: true,
  role: 'member',
  propertyCount: propertyCounts[index],
}));

const categoryFor = (subtype) => subtype.startsWith('Land') ? 'Land' : subtype === 'Commercial' ? 'Commercial' : 'Residential';

export function buildSeedProperties(ownerIds) {
  let sequence = 0;
  return TEST_USERS.flatMap((user, userIndex) => Array.from({ length: user.propertyCount }, (_, propertyIndex) => {
    const subtype = PROPERTY_TYPES[sequence % PROPERTY_TYPES.length];
    const number = sequence + 1;
    sequence += 1;
    const isLand = subtype.startsWith('Land');
    const isCommercial = subtype === 'Commercial';
    const isMultifamily = subtype === 'Apartments' || subtype.startsWith('Multifamily');
    return {
      owner_id: ownerIds[userIndex],
      title: `TEST - ${subtype} ${number}`,
      category: categoryFor(subtype),
      subtype,
      market_value: 275000 + number * 72500,
      debt: 65000 + number * 18500,
      noi: 18000 + number * 2250,
      rent_amount: 1800 + number * 175,
      rent_period: number % 2 ? 'monthly' : 'annual',
      square_feet: isLand ? 1200 + number * 100 : 1400 + number * 725,
      acreage: Number((1.25 + number * 0.63).toFixed(2)),
      bedroom_count: isCommercial || isLand ? 0 : Number((2 + number % 4 + (number % 2 ? 0.5 : 0)).toFixed(1)),
      bathroom_count: isCommercial || isLand ? 0 : Number((1.5 + number % 3).toFixed(1)),
      unit_count: isMultifamily ? 4 + number % 20 : 1,
      loading_bay_door_count: isCommercial ? 2 + number % 5 : 0,
      roll_up_door_count: isCommercial ? 1 + number % 4 : 0,
      tenant_count: isCommercial || isMultifamily ? 2 + number % 12 : 1,
      description: `[WEC TEST DATA] Complete ${subtype} record owned by ${user.full_name}, created to exercise property display, editing, registration, and matching workflows.`,
      motivation: 1 + ((number - 1) % 10),
      control_type: CONTROL_TYPES[(number - 1) % CONTROL_TYPES.length],
      address_line_1: `${400 + number * 13} Exchange Boulevard`,
      address_line_2: `Building ${String.fromCharCode(65 + number % 6)}`,
      city: number % 3 === 0 ? 'Spartanburg' : number % 2 ? 'Greenville' : 'Anderson',
      state: 'SC',
      postal_code: number % 3 === 0 ? '29306' : number % 2 ? '29601' : '29621',
      website_url: `https://properties.example.com/wec-test-${number}`,
      zoning: isLand ? 'PD' : isCommercial ? 'C-2' : 'R-M',
      status: 'available',
    };
  }));
}

function loadLocalEnvironment() {
  try {
    const contents = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
    for (const line of contents.split(/\r?\n/)) {
      const match = line.match(/^\s*([^#=]+)=(.*)$/);
      if (match && !process.env[match[1].trim()]) process.env[match[1].trim()] = match[2].trim();
    }
  } catch {
    // Environment variables may be supplied by the shell instead.
  }
}

async function listAllAuthUsers(client) {
  const users = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) return users;
  }
}

export async function seedTestData() {
  loadLocalEnvironment();
  const url = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error('Add VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.local before seeding.');

  const client = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
  const existingUsers = await listAllAuthUsers(client);
  const ownerIds = [];

  for (const profile of TEST_USERS) {
    let authUser = existingUsers.find((user) => user.email?.toLowerCase() === profile.email.toLowerCase());
    if (!authUser) {
      const { data, error } = await client.auth.admin.createUser({ email: profile.email, password: TEST_PASSWORD, email_confirm: true, user_metadata: { full_name: profile.full_name, test_account: true } });
      if (error) throw error;
      authUser = data.user;
    }
    ownerIds.push(authUser.id);
    const { propertyCount, role, email, ...profileValues } = profile;
    const { error: profileError } = await client.from('profiles').upsert({ id: authUser.id, ...profileValues }, { onConflict: 'id' });
    if (profileError) throw profileError;
    const { error: roleError } = await client.from('user_roles').upsert({ user_id: authUser.id, role }, { onConflict: 'user_id' });
    if (roleError) throw roleError;
  }

  const { error: deleteError } = await client.from('properties').delete().in('owner_id', ownerIds).like('title', 'TEST - %');
  if (deleteError) throw deleteError;
  const properties = buildSeedProperties(ownerIds);
  const { error: propertyError } = await client.from('properties').insert(properties);
  if (propertyError) throw propertyError;

  return { users: TEST_USERS.length, properties: properties.length, password: TEST_PASSWORD };
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  seedTestData().then((result) => {
    console.log(`Created or refreshed ${result.users} test users and ${result.properties} test properties.`);
    console.log(`Test login password: ${result.password}`);
  }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
