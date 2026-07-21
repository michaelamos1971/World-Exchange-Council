import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSeedProperties, CONTROL_TYPES, PROPERTY_TYPES, TEST_USERS } from '../scripts/seed-test-data.mjs';

test('seed contains ten complete users with one to five properties each', () => {
  assert.equal(TEST_USERS.length, 10);
  TEST_USERS.forEach((user) => {
    assert.ok(user.propertyCount >= 1 && user.propertyCount <= 5);
    ['email', 'full_name', 'address_line_1', 'address_line_2', 'city', 'state', 'postal_code', 'office_phone', 'mobile_phone', 'website', 'role'].forEach((field) => assert.notEqual(user[field], ''));
  });
});

test('seed creates thirty fully populated properties covering every property type', () => {
  const properties = buildSeedProperties(TEST_USERS.map((_, index) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`));
  assert.equal(properties.length, 30);
  PROPERTY_TYPES.forEach((type) => assert.ok(properties.some((property) => property.subtype === type), `Missing ${type}`));
  CONTROL_TYPES.forEach((controlType) => assert.ok(properties.some((property) => property.control_type === controlType), `Missing ${controlType}`));
  properties.forEach((property) => {
    Object.entries(property).forEach(([field, value]) => assert.notEqual(value, null, `${property.title}.${field} is null`));
    assert.ok(property.motivation >= 1 && property.motivation <= 10);
  });
});
