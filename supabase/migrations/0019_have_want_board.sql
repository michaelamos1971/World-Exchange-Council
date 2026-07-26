-- Add an event-specific Have / Want board. Administrators maintain the board,
-- while registered participants can revisit the records for their events.

create table if not exists public.have_want_entries (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name_snapshot text not null,
  description text not null check (length(trim(description)) > 0),
  entry_type text not null check (entry_type in ('have', 'want')),
  notes text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists have_want_entries_event_idx
  on public.have_want_entries(event_id, id);

alter table public.have_want_entries enable row level security;

drop policy if exists have_want_entries_event_select on public.have_want_entries;
drop policy if exists have_want_entries_admin_insert on public.have_want_entries;
drop policy if exists have_want_entries_admin_update on public.have_want_entries;
drop policy if exists have_want_entries_admin_delete on public.have_want_entries;

create policy have_want_entries_event_select
  on public.have_want_entries for select
  using (public.is_admin() or public.is_registered_for(event_id));

create policy have_want_entries_admin_insert
  on public.have_want_entries for insert
  with check (public.is_admin() and created_by = auth.uid());

create policy have_want_entries_admin_update
  on public.have_want_entries for update
  using (public.is_admin())
  with check (public.is_admin());

create policy have_want_entries_admin_delete
  on public.have_want_entries for delete
  using (public.is_admin());
