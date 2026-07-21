create table if not exists public.property_exchange_offers (
  id uuid primary key default gen_random_uuid(),
  initiated_by uuid not null references public.profiles(id),
  recipient_id uuid not null references public.profiles(id),
  offered_property_id uuid not null references public.properties(id),
  requested_property_id uuid not null references public.properties(id),
  ours_value numeric(14,2) not null,
  ours_debt numeric(14,2) not null,
  ours_equity numeric(14,2) generated always as (ours_value - ours_debt) stored,
  theirs_value numeric(14,2) not null,
  theirs_debt numeric(14,2) not null,
  theirs_equity numeric(14,2) generated always as (theirs_value - theirs_debt) stored,
  proposed_boot numeric(14,2) generated always as (abs((ours_value - ours_debt) - (theirs_value - theirs_debt))) stored,
  ours_notes text,
  theirs_notes text,
  status public.offer_status not null default 'proposed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (initiated_by <> recipient_id),
  check (offered_property_id <> requested_property_id)
);

alter table public.property_exchange_offers enable row level security;

drop policy if exists property_exchange_offers_parties_select on public.property_exchange_offers;
drop policy if exists property_exchange_offers_initiator_insert on public.property_exchange_offers;
drop policy if exists property_exchange_offers_parties_update on public.property_exchange_offers;

create policy property_exchange_offers_parties_select on public.property_exchange_offers
  for select using (initiated_by = auth.uid() or recipient_id = auth.uid() or public.is_admin());
create policy property_exchange_offers_initiator_insert on public.property_exchange_offers
  for insert with check (
    initiated_by = auth.uid()
    and recipient_id <> auth.uid()
    and exists (select 1 from public.properties ours where ours.id = offered_property_id and ours.owner_id = auth.uid())
    and exists (select 1 from public.properties theirs where theirs.id = requested_property_id and theirs.owner_id = recipient_id)
  );
create policy property_exchange_offers_parties_update on public.property_exchange_offers
  for update using (initiated_by = auth.uid() or recipient_id = auth.uid() or public.is_admin())
  with check (initiated_by = auth.uid() or recipient_id = auth.uid() or public.is_admin());

create or replace function public.offer_member_directory()
returns table (user_id uuid, full_name text)
language sql
security definer
stable
set search_path = public, auth
as $$
  select p.id, p.full_name
  from public.profiles p
  where auth.uid() is not null and p.is_active and p.id <> auth.uid()
  order by p.full_name;
$$;

create or replace function public.offer_properties_for_member(p_owner_id uuid)
returns table (property_id uuid, title text, subtype text, market_value numeric, debt numeric)
language sql
security definer
stable
set search_path = public, auth
as $$
  select p.id, p.title, p.subtype, p.market_value, p.debt
  from public.properties p
  join public.profiles owner on owner.id = p.owner_id
  where auth.uid() is not null
    and owner.is_active
    and p.owner_id = p_owner_id
    and p.status <> 'inactive'::public.property_status
  order by p.title;
$$;

revoke all on function public.offer_member_directory() from public;
revoke all on function public.offer_properties_for_member(uuid) from public;
grant execute on function public.offer_member_directory() to authenticated;
grant execute on function public.offer_properties_for_member(uuid) to authenticated;
