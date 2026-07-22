import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  new URL('../supabase/migrations/0018_secure_property_exchange_offer_rpc.sql', import.meta.url),
  'utf8',
);

test('secure offer creation derives the initiator from the signed-in user', () => {
  assert.match(migration, /current_user_id uuid := auth\.uid\(\)/);
  assert.match(migration, /and owner_id = current_user_id/);
});

test('secure offer creation verifies the requested property belongs to the recipient', () => {
  assert.match(migration, /property\.owner_id = p_recipient_id/);
  assert.match(migration, /property\.status <> 'inactive'/);
});

test('only authenticated users can execute the offer function', () => {
  assert.match(migration, /grant execute on function public\.create_property_exchange_offer[\s\S]*to authenticated/);
});
