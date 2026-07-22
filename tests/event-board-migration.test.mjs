import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  new URL('../supabase/migrations/0017_event_scoped_exchange_boards.sql', import.meta.url),
  'utf8',
);

test('cash, paper, personal property, and services records are scoped to events', () => {
  assert.match(migration, /alter table public\.cash_paper_entries[\s\S]*add column if not exists event_id/);
  assert.match(migration, /alter table public\.personal_property_service_entries[\s\S]*add column if not exists event_id/);
});

test('registered event participants receive read access to saved board records', () => {
  assert.match(migration, /cash_paper_entries_event_select[\s\S]*public\.is_registered_for\(event_id\)/);
  assert.match(migration, /personal_property_service_entries_event_select[\s\S]*public\.is_registered_for\(event_id\)/);
});

test('Zander board state and match results are saved with the event board', () => {
  assert.match(migration, /add column if not exists board_data jsonb/);
  assert.match(migration, /add column if not exists match_data jsonb/);
});
