import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  new URL('../supabase/migrations/0019_have_want_board.sql', import.meta.url),
  'utf8',
);

test('Have / Want entries belong to a meeting or event', () => {
  assert.match(migration, /event_id uuid not null references public\.events/);
  assert.match(migration, /entry_type text not null check \(entry_type in \('have', 'want'\)\)/);
});

test('only administrators can maintain Have / Want entries', () => {
  assert.match(migration, /have_want_entries_admin_insert[\s\S]*public\.is_admin\(\)/);
  assert.match(migration, /have_want_entries_admin_update[\s\S]*public\.is_admin\(\)/);
});

test('registered participants can revisit their event board', () => {
  assert.match(migration, /have_want_entries_event_select[\s\S]*public\.is_registered_for\(event_id\)/);
});
