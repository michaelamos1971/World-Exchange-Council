import assert from 'node:assert/strict';
import test from 'node:test';
import { isProfileComplete, profileUpdatePayload, toEditableProfile } from '../src/lib/profile.js';

test('database profile fields are prepared for the profile editor', () => {
  const profile = toEditableProfile({
    id: 'user-1',
    full_name: 'Jordan Ellis',
    address_line_1: '100 Main Street',
    office_phone: '864-555-0100',
  }, { id: 'user-1', email: 'jordan@example.com' });

  assert.equal(profile.fullName, 'Jordan Ellis');
  assert.equal(profile.addressLine1, '100 Main Street');
  assert.equal(profile.officePhone, '864-555-0100');
  assert.equal(profile.email, 'jordan@example.com');
  assert.equal(isProfileComplete(profile), true);
});

test('a member profile update excludes administrator-only role and status fields', () => {
  const payload = profileUpdatePayload({
    fullName: ' Jordan Ellis ',
    addressLine1: '',
    addressLine2: '',
    city: 'Anderson',
    state: 'sc',
    postalCode: '29621',
    officePhone: '',
    mobilePhone: '864-555-0111',
    website: 'https://example.com',
    role: 'admin',
    isActive: false,
  });

  assert.equal(payload.full_name, 'Jordan Ellis');
  assert.equal(payload.state, 'SC');
  assert.equal('role' in payload, false);
  assert.equal('is_active' in payload, false);
});
