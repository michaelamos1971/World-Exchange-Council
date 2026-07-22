import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  new URL('../supabase/migrations/0016_repair_registration_display_codes.sql', import.meta.url),
  'utf8',
);

test('repairs legacy registrations before requiring participant numbers', () => {
  const backfill = migration.indexOf('where registration.participant_number is null');
  const constraint = migration.indexOf('alter column participant_number set not null');

  assert.ok(backfill >= 0);
  assert.ok(constraint > backfill);
});

test('registration RPC repairs a missing number before generating display codes', () => {
  const repair = migration.indexOf('if registration_row.participant_number is null then');
  const displayCode = migration.indexOf("registration_row.participant_number::text || chr(64 + property_position)");

  assert.ok(repair >= 0);
  assert.ok(displayCode > repair);
});
