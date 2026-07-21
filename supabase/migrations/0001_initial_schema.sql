create extension if not exists pgcrypto;

do $$ begin create type public.app_role as enum ('member', 'admin'); exception when duplicate_object then null; end $$;
do $$ begin create type public.event_kind as enum ('meeting', 'event'); exception when duplicate_object then null; end $$;
do $$ begin create type public.event_status as enum ('draft', 'published', 'completed', 'cancelled'); exception when duplicate_object then null; end $$;
do $$ begin create type public.registration_status as enum ('pending_payment', 'registered', 'cancelled', 'attended', 'no_show'); exception when duplicate_object then null; end $$;
do $$ begin create type public.property_status as enum ('draft', 'available', 'inactive'); exception when duplicate_object then null; end $$;
do $$ begin create type public.offer_status as enum ('proposed', 'countered', 'accepted', 'declined', 'withdrawn'); exception when duplicate_object then null; end $$;
do $$ begin create type public.board_status as enum ('draft', 'locked', 'archived'); exception when duplicate_object then null; end $$;
do $$ begin create type public.offer_type as enum ('cash', 'paper', 'personal_property', 'service'); exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  address_line_1 text,
  address_line_2 text,
  city text,
  state text,
  postal_code text,
  office_phone text,
  mobile_phone text,
  website text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role public.app_role not null default 'member',
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  kind public.event_kind not null,
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  address_line_1 text not null,
  address_line_2 text,
  city text not null,
  state text not null,
  postal_code text not null,
  cost numeric(12,2) not null default 0 check (cost >= 0),
  capacity integer not null check (capacity > 0),
  contact_name text not null,
  contact_phone text not null,
  contact_email text not null,
  status public.event_status not null default 'draft',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  participant_number integer,
  status public.registration_status not null default 'pending_payment',
  amount_due numeric(12,2) not null default 0,
  amount_paid numeric(12,2) not null default 0,
  payment_provider text,
  payment_reference text,
  confirmation_sent_at timestamptz,
  registered_at timestamptz,
  cancelled_at timestamptz,
  attended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id),
  unique (event_id, participant_number),
  check (participant_number is null or participant_number > 0)
);

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null,
  subtype text not null,
  market_value numeric(14,2) not null check (market_value >= 0),
  debt numeric(14,2) not null default 0 check (debt >= 0),
  equity numeric(14,2) generated always as (market_value - debt) stored,
  noi numeric(14,2),
  square_feet numeric(14,2),
  acreage numeric(14,4),
  unit_count integer,
  loading_bay_door_count integer,
  tenant_count integer,
  description text,
  address_line_1 text not null,
  address_line_2 text,
  city text not null,
  state text not null,
  postal_code text not null,
  zoning text,
  status public.property_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.event_properties (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.event_registrations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  property_id uuid not null references public.properties(id),
  property_sequence integer not null check (property_sequence > 0),
  display_code text not null,
  property_snapshot jsonb not null,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  unique (event_id, property_id),
  unique (event_id, display_code),
  unique (registration_id, property_sequence)
);

create table if not exists public.listed_offers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  offer_type public.offer_type not null,
  name text not null,
  description text,
  amount_or_value numeric(14,2) not null check (amount_or_value >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exchange_offers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  initiated_by uuid not null references public.profiles(id),
  offered_event_property_id uuid not null references public.event_properties(id),
  requested_event_property_id uuid not null references public.event_properties(id),
  proposed_boot numeric(14,2) not null default 0,
  boot_description text,
  status public.offer_status not null default 'proposed',
  parent_offer_id uuid references public.exchange_offers(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (offered_event_property_id <> requested_event_property_id)
);

create table if not exists public.exchange_offer_parties (
  offer_id uuid not null references public.exchange_offers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  party_role text not null check (party_role in ('initiator', 'recipient')),
  response_status text,
  responded_at timestamptz,
  primary key (offer_id, user_id)
);

create table if not exists public.zander_boards (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references public.events(id) on delete cascade,
  status public.board_status not null default 'draft',
  version integer not null default 1,
  locked_at timestamptz,
  locked_by uuid references public.profiles(id),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.zander_board_entries (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.zander_boards(id) on delete cascade,
  event_property_id uuid not null references public.event_properties(id),
  display_code text not null,
  value_snapshot numeric(14,2) not null,
  debt_snapshot numeric(14,2) not null,
  equity_snapshot numeric(14,2) not null,
  boot numeric(14,2) not null default 0,
  boot_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (board_id, event_property_id),
  unique (board_id, display_code)
);

create table if not exists public.zander_relationships (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.zander_boards(id) on delete cascade,
  from_entry_id uuid not null references public.zander_board_entries(id) on delete cascade,
  to_entry_id uuid not null references public.zander_board_entries(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (board_id, from_entry_id, to_entry_id),
  check (from_entry_id <> to_entry_id)
);

create table if not exists public.match_runs (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.zander_boards(id) on delete cascade,
  board_version integer not null,
  max_cycle_length integer not null default 4 check (max_cycle_length between 2 and 4),
  run_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.exchange_matches (
  id uuid primary key default gen_random_uuid(),
  match_run_id uuid not null references public.match_runs(id) on delete cascade,
  cycle_length integer not null check (cycle_length between 2 and 4),
  canonical_key text not null,
  created_at timestamptz not null default now(),
  unique (match_run_id, canonical_key)
);

create table if not exists public.exchange_match_entries (
  match_id uuid not null references public.exchange_matches(id) on delete cascade,
  board_entry_id uuid not null references public.zander_board_entries(id),
  position integer not null check (position > 0),
  primary key (match_id, board_entry_id),
  unique (match_id, position)
);

create table if not exists public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  recipient text not null,
  template_name text not null,
  payload jsonb not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  attempts integer not null default 0,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists event_registrations_event_status_idx on public.event_registrations(event_id, status);
create index if not exists properties_owner_idx on public.properties(owner_id);
create index if not exists event_properties_event_idx on public.event_properties(event_id);
create index if not exists exchange_offer_parties_user_idx on public.exchange_offer_parties(user_id);
create index if not exists zander_relationships_from_idx on public.zander_relationships(board_id, from_entry_id);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin') $$;

create or replace function public.is_registered_for(target_event uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.event_registrations where event_id = target_event and user_id = auth.uid() and status in ('registered', 'attended')) $$;

create or replace function public.is_offer_party(target_offer uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.exchange_offer_parties where offer_id = target_offer and user_id = auth.uid()) $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'member')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.properties enable row level security;
alter table public.event_properties enable row level security;
alter table public.listed_offers enable row level security;
alter table public.exchange_offers enable row level security;
alter table public.exchange_offer_parties enable row level security;
alter table public.zander_boards enable row level security;
alter table public.zander_board_entries enable row level security;
alter table public.zander_relationships enable row level security;
alter table public.match_runs enable row level security;
alter table public.exchange_matches enable row level security;
alter table public.exchange_match_entries enable row level security;
alter table public.email_outbox enable row level security;

drop policy if exists profiles_self_or_admin_select on public.profiles;
drop policy if exists profiles_self_or_admin_update on public.profiles;
drop policy if exists roles_self_or_admin_select on public.user_roles;
drop policy if exists roles_admin_write on public.user_roles;
drop policy if exists events_authenticated_select on public.events;
drop policy if exists events_admin_write on public.events;
drop policy if exists registrations_self_or_admin_select on public.event_registrations;
drop policy if exists registrations_self_insert on public.event_registrations;
drop policy if exists registrations_self_cancel_or_admin on public.event_registrations;
drop policy if exists properties_owner_or_admin_select on public.properties;
drop policy if exists properties_owner_insert on public.properties;
drop policy if exists properties_owner_or_admin_update on public.properties;
drop policy if exists event_properties_registered_select on public.event_properties;
drop policy if exists event_properties_owner_insert on public.event_properties;
drop policy if exists event_properties_admin_update on public.event_properties;
drop policy if exists listed_offers_authenticated_select on public.listed_offers;
drop policy if exists listed_offers_owner_write on public.listed_offers;
drop policy if exists exchange_offers_parties_select on public.exchange_offers;
drop policy if exists exchange_offers_initiator_insert on public.exchange_offers;
drop policy if exists exchange_offers_parties_update on public.exchange_offers;
drop policy if exists offer_parties_involved_select on public.exchange_offer_parties;
drop policy if exists offer_parties_initiator_insert on public.exchange_offer_parties;
drop policy if exists boards_registered_select on public.zander_boards;
drop policy if exists boards_admin_write on public.zander_boards;
drop policy if exists board_entries_registered_select on public.zander_board_entries;
drop policy if exists board_entries_admin_write on public.zander_board_entries;
drop policy if exists board_relationships_registered_select on public.zander_relationships;
drop policy if exists board_relationships_admin_write on public.zander_relationships;
drop policy if exists match_runs_registered_select on public.match_runs;
drop policy if exists match_runs_admin_write on public.match_runs;
drop policy if exists matches_registered_select on public.exchange_matches;
drop policy if exists match_entries_registered_select on public.exchange_match_entries;
drop policy if exists email_outbox_admin_only on public.email_outbox;

create policy profiles_self_or_admin_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_self_or_admin_update on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
create policy roles_self_or_admin_select on public.user_roles for select using (user_id = auth.uid() or public.is_admin());
create policy roles_admin_write on public.user_roles for all using (public.is_admin()) with check (public.is_admin());

create policy events_authenticated_select on public.events for select to authenticated using (status <> 'draft' or public.is_admin());
create policy events_admin_write on public.events for all using (public.is_admin()) with check (public.is_admin());

create policy registrations_self_or_admin_select on public.event_registrations for select using (user_id = auth.uid() or public.is_admin());
create policy registrations_self_insert on public.event_registrations for insert with check (user_id = auth.uid());
create policy registrations_self_cancel_or_admin on public.event_registrations for update using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());

create policy properties_owner_or_admin_select on public.properties for select using (owner_id = auth.uid() or public.is_admin());
create policy properties_owner_insert on public.properties for insert with check (owner_id = auth.uid());
create policy properties_owner_or_admin_update on public.properties for update using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());

create policy event_properties_registered_select on public.event_properties for select using (public.is_registered_for(event_id) or public.is_admin());
create policy event_properties_owner_insert on public.event_properties for insert with check (
  exists (select 1 from public.event_registrations r join public.properties p on p.owner_id = r.user_id where r.id = registration_id and r.user_id = auth.uid() and p.id = property_id)
);
create policy event_properties_admin_update on public.event_properties for update using (public.is_admin()) with check (public.is_admin());

create policy listed_offers_authenticated_select on public.listed_offers for select to authenticated using (is_active or owner_id = auth.uid() or public.is_admin());
create policy listed_offers_owner_write on public.listed_offers for all using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());

create policy exchange_offers_parties_select on public.exchange_offers for select using (public.is_offer_party(id) or public.is_admin());
create policy exchange_offers_initiator_insert on public.exchange_offers for insert with check (initiated_by = auth.uid());
create policy exchange_offers_parties_update on public.exchange_offers for update using (public.is_offer_party(id) or public.is_admin()) with check (public.is_offer_party(id) or public.is_admin());
create policy offer_parties_involved_select on public.exchange_offer_parties for select using (user_id = auth.uid() or public.is_offer_party(offer_id) or public.is_admin());
create policy offer_parties_initiator_insert on public.exchange_offer_parties for insert with check (
  exists (select 1 from public.exchange_offers o where o.id = offer_id and o.initiated_by = auth.uid()) or public.is_admin()
);

create policy boards_registered_select on public.zander_boards for select using (public.is_registered_for(event_id) or public.is_admin());
create policy boards_admin_write on public.zander_boards for all using (public.is_admin()) with check (public.is_admin());
create policy board_entries_registered_select on public.zander_board_entries for select using (
  exists (select 1 from public.zander_boards b where b.id = board_id and (public.is_registered_for(b.event_id) or public.is_admin()))
);
create policy board_entries_admin_write on public.zander_board_entries for all using (public.is_admin()) with check (public.is_admin());
create policy board_relationships_registered_select on public.zander_relationships for select using (
  exists (select 1 from public.zander_boards b where b.id = board_id and (public.is_registered_for(b.event_id) or public.is_admin()))
);
create policy board_relationships_admin_write on public.zander_relationships for all using (public.is_admin()) with check (public.is_admin());

create policy match_runs_registered_select on public.match_runs for select using (
  exists (select 1 from public.zander_boards b where b.id = board_id and (public.is_registered_for(b.event_id) or public.is_admin()))
);
create policy match_runs_admin_write on public.match_runs for all using (public.is_admin()) with check (public.is_admin());
create policy matches_registered_select on public.exchange_matches for select using (
  exists (select 1 from public.match_runs mr join public.zander_boards b on b.id = mr.board_id where mr.id = match_run_id and (public.is_registered_for(b.event_id) or public.is_admin()))
);
create policy match_entries_registered_select on public.exchange_match_entries for select using (
  exists (select 1 from public.exchange_matches m join public.match_runs mr on mr.id = m.match_run_id join public.zander_boards b on b.id = mr.board_id where m.id = match_id and (public.is_registered_for(b.event_id) or public.is_admin()))
);

create policy email_outbox_admin_only on public.email_outbox for all using (public.is_admin()) with check (public.is_admin());
