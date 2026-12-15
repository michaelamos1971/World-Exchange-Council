begin;

create table if not exists public.event_asset_exchange_offers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  offered_by uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  offered_asset jsonb not null,
  requested_asset jsonb not null,
  proposed_boot numeric generated always as (
    abs(((offered_asset->>'value')::numeric - (offered_asset->>'debt')::numeric)
      - ((requested_asset->>'value')::numeric - (requested_asset->>'debt')::numeric))
  ) stored,
  ours_notes text,
  theirs_notes text,
  status public.offer_status not null default 'proposed',
  created_at timestamptz not null default now(),
  check (offered_by <> recipient_id)
);

create index if not exists event_asset_exchange_offers_event_idx
  on public.event_asset_exchange_offers (event_id, created_at, id);

alter table public.event_asset_exchange_offers enable row level security;
revoke all on public.event_asset_exchange_offers from public, anon, authenticated;
grant select, update (status) on public.event_asset_exchange_offers to authenticated;

drop policy if exists event_asset_offers_parties_read on public.event_asset_exchange_offers;
create policy event_asset_offers_parties_read on public.event_asset_exchange_offers
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active)
    and (auth.uid() in (offered_by, recipient_id) or public.is_admin())
  );

drop policy if exists event_asset_offers_recipient_accept on public.event_asset_exchange_offers;
create policy event_asset_offers_recipient_accept on public.event_asset_exchange_offers
  for update to authenticated
  using (
    recipient_id = auth.uid() and status = 'proposed'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active)
  )
  with check (recipient_id = auth.uid() and status = 'accepted');

-- Resolve both sides from current event data. These lookups are internal to the admin RPC.
create or replace function public.resolve_event_offer_asset(p_event_id uuid, p_kind text, p_id text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'kind', p_kind, 'id', p_id, 'owner_id', asset.owner_id,
    'owner_name', concat_ws(' · ', registration.participant_number, owner.full_name), 'label', asset.label,
    'value', asset.value, 'debt', asset.debt
  )
  from (
    select p.owner_id, concat_ws(' · ', ep.display_code, p.title) as label, p.market_value as value, p.debt
    from public.event_properties ep
    join public.properties p on p.id = ep.property_id
    where p_kind = 'property' and ep.event_id = p_event_id and ep.removed_at is null
      and p.id = case when p_kind = 'property' then p_id::uuid end
    union all
    select e.user_id, initcap(e.instrument::text), e.amount, 0
    from public.cash_paper_entries e
    where p_kind = 'cash_paper' and e.event_id = p_event_id
      and e.id = case when p_kind = 'cash_paper' then p_id::bigint end
    union all
    select e.user_id, initcap(e.entry_type) || ' · ' || e.description, null, null
    from public.have_want_entries e
    where p_kind = 'have_want' and e.event_id = p_event_id
      and e.id = case when p_kind = 'have_want' then p_id::bigint end
    union all
    select e.user_id, concat_ws(' · ', initcap(replace(e.resource_type, '_', ' ')), nullif(e.notes, '')), e.value, 0
    from public.personal_property_service_entries e
    where p_kind = 'personal_service' and e.event_id = p_event_id
      and e.id = case when p_kind = 'personal_service' then p_id::bigint end
  ) asset
  join public.profiles owner on owner.id = asset.owner_id
  left join public.event_registrations registration
    on registration.event_id = p_event_id and registration.user_id = asset.owner_id;
$$;

revoke all on function public.resolve_event_offer_asset(uuid, text, text) from public, anon, authenticated;

create or replace function public.create_event_asset_exchange_offer(
  p_event_id uuid, p_offered_kind text, p_offered_id text, p_requested_kind text, p_requested_id text,
  p_ours_notes text default null, p_theirs_notes text default null
)
returns public.event_asset_exchange_offers
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  ours jsonb;
  theirs jsonb;
  saved public.event_asset_exchange_offers;
begin
  if actor is null or not public.is_admin()
    or not exists (select 1 from public.profiles p where p.id = actor and p.is_active) then
    raise exception 'An active administrator account is required.' using errcode = '42501';
  end if;

  select public.resolve_event_offer_asset(p_event_id, p_offered_kind, p_offered_id),
    public.resolve_event_offer_asset(p_event_id, p_requested_kind, p_requested_id)
  into ours, theirs;

  if ours is null or theirs is null then
    raise exception 'Both assets must be listed for this meeting or event.';
  end if;
  if ours->>'owner_id' = theirs->>'owner_id' then
    raise exception 'Choose assets from two different participants.';
  end if;

  insert into public.event_asset_exchange_offers (
    event_id, created_by, offered_by, recipient_id, offered_asset, requested_asset, ours_notes, theirs_notes
  ) values (
    p_event_id, actor, (ours->>'owner_id')::uuid, (theirs->>'owner_id')::uuid,
    ours, theirs, nullif(btrim(p_ours_notes), ''), nullif(btrim(p_theirs_notes), '')
  ) returning * into saved;
  return saved;
end;
$$;

revoke all on function public.create_event_asset_exchange_offer(uuid, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_event_asset_exchange_offer(uuid, text, text, text, text, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
