-- Apply after 0033_event_asset_exchange_offers.sql.
begin;

alter table public.event_asset_exchange_offers add column if not exists offer_revision integer not null default 1;
alter table public.property_exchange_offers add column if not exists offer_revision integer not null default 1;

-- Members can still retrieve offers they created before leaving an admin role.
drop policy if exists event_asset_offers_parties_read on public.event_asset_exchange_offers;
create policy event_asset_offers_parties_read on public.event_asset_exchange_offers
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active)
    and (auth.uid() in (offered_by, recipient_id, created_by) or public.is_admin())
  );

create or replace function public.list_property_exchange_offers()
returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(o) || jsonb_build_object(
    'from_name', maker.full_name, 'to_name', recipient.full_name,
    'offered_title', ours.title, 'requested_title', theirs.title
  )
  from public.property_exchange_offers o
  join public.profiles maker on maker.id = o.initiated_by
  join public.profiles recipient on recipient.id = o.recipient_id
  join public.properties ours on ours.id = o.offered_property_id
  join public.properties theirs on theirs.id = o.requested_property_id
  where exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active)
    and (auth.uid() in (o.initiated_by, o.recipient_id) or public.is_admin())
  order by o.created_at desc, o.id;
$$;

-- Edits use a validated RPC. Recipients can update only the acceptance status.
revoke update on public.property_exchange_offers from public, anon, authenticated;
grant update (status) on public.property_exchange_offers to authenticated;
drop policy if exists property_exchange_offers_parties_update on public.property_exchange_offers;
drop policy if exists property_exchange_offers_recipient_accept on public.property_exchange_offers;
create policy property_exchange_offers_recipient_accept on public.property_exchange_offers
  for update to authenticated
  using (
    recipient_id = auth.uid() and status = 'proposed'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active)
  )
  with check (recipient_id = auth.uid() and status = 'accepted');

create or replace function public.edit_exchange_offer(
  p_offer_id uuid, p_revision integer, p_event_offer boolean, p_offered_kind text, p_offered_id text,
  p_requested_kind text, p_requested_id text, p_recipient_id uuid,
  p_ours_notes text, p_theirs_notes text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  admin boolean := public.is_admin();
  event_offer public.event_asset_exchange_offers;
  property_offer public.property_exchange_offers;
  ours jsonb;
  theirs jsonb;
  offered_property public.properties;
  requested_property public.properties;
  revised_ours_notes text := nullif(btrim(p_ours_notes), '');
  revised_theirs_notes text := nullif(btrim(p_theirs_notes), '');
begin
  if actor is null or not exists (select 1 from public.profiles p where p.id = actor and p.is_active) then
    raise exception 'An active account is required.' using errcode = '42501';
  end if;

  if p_event_offer then
    select * into event_offer from public.event_asset_exchange_offers o where o.id = p_offer_id for update;
    if not found or (not admin and event_offer.created_by is distinct from actor) then
      raise exception 'Only the creator or an administrator can edit the offer.' using errcode = '42501';
    end if;
    if event_offer.offer_revision is distinct from p_revision then
      raise exception 'This offer has changed. Reopen it before editing.';
    end if;

    ours := event_offer.offered_asset;
    theirs := event_offer.requested_asset;
    if (ours->>'kind', ours->>'id') is distinct from (p_offered_kind, p_offered_id)
      or (theirs->>'kind', theirs->>'id') is distinct from (p_requested_kind, p_requested_id) then
      if not admin then
        raise exception 'Only administrators can change the assets on an event offer.' using errcode = '42501';
      end if;
      if (ours->>'kind', ours->>'id') is distinct from (p_offered_kind, p_offered_id) then
        ours := public.resolve_event_offer_asset(event_offer.event_id, p_offered_kind, p_offered_id);
      end if;
      if (theirs->>'kind', theirs->>'id') is distinct from (p_requested_kind, p_requested_id) then
        theirs := public.resolve_event_offer_asset(event_offer.event_id, p_requested_kind, p_requested_id);
      end if;
      if ours is null or theirs is null or ours->>'owner_id' = theirs->>'owner_id' then
        raise exception 'Choose assets from two different participants at this meeting or event.';
      end if;
    end if;

    update public.event_asset_exchange_offers set
      offered_asset = ours, requested_asset = theirs,
      offered_by = (ours->>'owner_id')::uuid, recipient_id = (theirs->>'owner_id')::uuid,
      ours_notes = revised_ours_notes, theirs_notes = revised_theirs_notes,
      status = 'proposed', offer_revision = event_offer.offer_revision + 1
    where id = event_offer.id;
  else
    select * into property_offer from public.property_exchange_offers o where o.id = p_offer_id for update;
    if not found or (not admin and property_offer.initiated_by is distinct from actor) then
      raise exception 'Only the creator or an administrator can edit the offer.' using errcode = '42501';
    end if;
    if property_offer.offer_revision is distinct from p_revision then
      raise exception 'This offer has changed. Reopen it before editing.';
    end if;
    if p_recipient_id is null or p_recipient_id = property_offer.initiated_by then
      raise exception 'Choose another council member for this exchange offer.';
    end if;

    if property_offer.offered_property_id is distinct from p_offered_id::uuid then
      select p.* into offered_property from public.properties p
        where p.id = p_offered_id::uuid and p.owner_id = property_offer.initiated_by;
      if not found then
        raise exception 'The offered property must belong to the original offer creator.';
      end if;
    end if;

    if property_offer.requested_property_id is distinct from p_requested_id::uuid
      or property_offer.recipient_id is distinct from p_recipient_id then
      select p.* into requested_property from public.properties p
        join public.profiles owner on owner.id = p.owner_id
        where p.id = p_requested_id::uuid and p.owner_id = p_recipient_id
          and p.status <> 'inactive' and owner.is_active;
      if not found then
        raise exception 'The requested property must be available for the chosen council member.';
      end if;
    end if;

    update public.property_exchange_offers set
      recipient_id = p_recipient_id, offered_property_id = p_offered_id::uuid, requested_property_id = p_requested_id::uuid,
      ours_value = coalesce(offered_property.market_value, property_offer.ours_value),
      ours_debt = coalesce(offered_property.debt, property_offer.ours_debt),
      theirs_value = coalesce(requested_property.market_value, property_offer.theirs_value),
      theirs_debt = coalesce(requested_property.debt, property_offer.theirs_debt),
      ours_notes = revised_ours_notes, theirs_notes = revised_theirs_notes,
      status = 'proposed', updated_at = now(), offer_revision = property_offer.offer_revision + 1
    where id = property_offer.id;
  end if;
end;
$$;

revoke all on function public.list_property_exchange_offers() from public, anon, authenticated;
grant execute on function public.list_property_exchange_offers() to authenticated;
revoke all on function public.edit_exchange_offer(uuid, integer, boolean, text, text, text, text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.edit_exchange_offer(uuid, integer, boolean, text, text, text, text, uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
