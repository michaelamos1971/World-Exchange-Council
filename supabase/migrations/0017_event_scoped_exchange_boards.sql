-- Scope each exchange-resource board to a meeting or event and allow its
-- registered participants to revisit the saved information.

create or replace function public.is_registered_for(target_event uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.event_registrations
    where event_id = target_event
      and user_id = auth.uid()
      and status in ('pending_payment', 'registered', 'attended')
  )
$$;

alter table public.cash_paper_entries
  add column if not exists event_id uuid references public.events(id) on delete cascade,
  add column if not exists name_snapshot text;

update public.cash_paper_entries entry
set name_snapshot = profile.full_name
from public.profiles profile
where profile.id = entry.user_id
  and entry.name_snapshot is null;

create index if not exists cash_paper_entries_event_idx
  on public.cash_paper_entries(event_id, id);

drop policy if exists cash_paper_entries_admin_select on public.cash_paper_entries;
drop policy if exists cash_paper_entries_admin_insert on public.cash_paper_entries;
drop policy if exists cash_paper_entries_admin_update on public.cash_paper_entries;
drop policy if exists cash_paper_entries_admin_delete on public.cash_paper_entries;
drop policy if exists cash_paper_entries_event_select on public.cash_paper_entries;

create policy cash_paper_entries_event_select
  on public.cash_paper_entries for select
  using (public.is_admin() or (event_id is not null and public.is_registered_for(event_id)));

create policy cash_paper_entries_admin_insert
  on public.cash_paper_entries for insert
  with check (public.is_admin() and created_by = auth.uid() and event_id is not null);

create policy cash_paper_entries_admin_update
  on public.cash_paper_entries for update
  using (public.is_admin())
  with check (public.is_admin() and event_id is not null);

create policy cash_paper_entries_admin_delete
  on public.cash_paper_entries for delete
  using (public.is_admin());

alter table public.personal_property_service_entries
  add column if not exists event_id uuid references public.events(id) on delete cascade,
  add column if not exists name_snapshot text;

update public.personal_property_service_entries entry
set name_snapshot = profile.full_name
from public.profiles profile
where profile.id = entry.user_id
  and entry.name_snapshot is null;

create index if not exists personal_property_service_entries_event_idx
  on public.personal_property_service_entries(event_id, id);

drop policy if exists "Admins can view personal property and services" on public.personal_property_service_entries;
drop policy if exists "Admins can add personal property and services" on public.personal_property_service_entries;
drop policy if exists "Admins can update personal property and services" on public.personal_property_service_entries;
drop policy if exists "Admins can delete personal property and services" on public.personal_property_service_entries;
drop policy if exists personal_property_service_entries_event_select on public.personal_property_service_entries;

create policy personal_property_service_entries_event_select
  on public.personal_property_service_entries for select
  using (public.is_admin() or (event_id is not null and public.is_registered_for(event_id)));

create policy "Admins can add personal property and services"
  on public.personal_property_service_entries for insert
  with check (public.is_admin() and created_by = auth.uid() and event_id is not null);

create policy "Admins can update personal property and services"
  on public.personal_property_service_entries for update
  using (public.is_admin())
  with check (public.is_admin() and event_id is not null);

create policy "Admins can delete personal property and services"
  on public.personal_property_service_entries for delete
  using (public.is_admin());

alter table public.zander_boards
  add column if not exists workflow_phase text not null default 'adding'
    check (workflow_phase in ('adding', 'review', 'locked')),
  add column if not exists board_data jsonb not null default '[]'::jsonb,
  add column if not exists match_data jsonb not null default '[]'::jsonb;

insert into public.zander_boards (event_id, created_by)
select event.id, event.created_by
from public.events event
where not exists (
  select 1 from public.zander_boards board where board.event_id = event.id
);

