-- Apply after 0034_exchange_offer_management.sql.
begin;

create or replace function public.create_event_asset_exchange_offer(
  p_event_id uuid, p_offered_kind text, p_offered_id text, p_requested_kind text, p_requested_id text,
  p_ours_notes text default null, p_theirs_notes text default null
)
returns public.event_asset_exchange_offers
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  admin boolean := public.is_admin();
  ours jsonb;
  theirs jsonb;
  saved public.event_asset_exchange_offers;
begin
  if actor is null or not exists (select 1 from public.profiles p where p.id = actor and p.is_active)
    or (not admin and not public.is_registered_for(p_event_id)) then
    raise exception 'An active administrator or registered attendee is required.' using errcode = '42501';
  end if;

  select public.resolve_event_offer_asset(p_event_id, p_offered_kind, p_offered_id),
    public.resolve_event_offer_asset(p_event_id, p_requested_kind, p_requested_id)
  into ours, theirs;

  if ours is null or theirs is null then
    raise exception 'Both assets must be listed for this meeting or event.';
  end if;
  if not admin and (ours->>'owner_id')::uuid is distinct from actor then
    raise exception 'Choose one of your own event assets to offer.' using errcode = '42501';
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

-- Keep the prior edit RPC available for existing clients.
create or replace function public.edit_worksheet_exchange_offer(
  p_offer_id uuid, p_revision integer, p_offered_kind text, p_offered_id text,
  p_requested_kind text, p_requested_id text, p_ours_notes text, p_theirs_notes text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  admin boolean := public.is_admin();
  current_offer public.event_asset_exchange_offers;
  ours jsonb;
  theirs jsonb;
  offered_changed boolean;
  requested_changed boolean;
begin
  if actor is null or not exists (select 1 from public.profiles p where p.id = actor and p.is_active) then
    raise exception 'An active account is required.' using errcode = '42501';
  end if;

  select * into current_offer from public.event_asset_exchange_offers o where o.id = p_offer_id for update;
  if not found or (not admin and current_offer.created_by is distinct from actor) then
    raise exception 'Only the creator or an administrator can edit the offer.' using errcode = '42501';
  end if;
  if current_offer.offer_revision is distinct from p_revision then
    raise exception 'This offer has changed. Refresh Exchange Offers and try again.';
  end if;

  ours := current_offer.offered_asset;
  theirs := current_offer.requested_asset;
  offered_changed := (ours->>'kind', ours->>'id') is distinct from (p_offered_kind, p_offered_id);
  requested_changed := (theirs->>'kind', theirs->>'id') is distinct from (p_requested_kind, p_requested_id);
  if offered_changed or requested_changed then
    if not admin and (current_offer.offered_by is distinct from actor or not public.is_registered_for(current_offer.event_id)) then
      raise exception 'Only administrators or registered creators offering their own asset can change these selections.' using errcode = '42501';
    end if;
    select
      case when offered_changed then public.resolve_event_offer_asset(current_offer.event_id, p_offered_kind, p_offered_id) else ours end,
      case when requested_changed then public.resolve_event_offer_asset(current_offer.event_id, p_requested_kind, p_requested_id) else theirs end
    into ours, theirs;
    if ours is null or theirs is null or ours->>'owner_id' = theirs->>'owner_id' then
      raise exception 'Choose assets from two different participants at this meeting or event.';
    end if;
    if not admin and (ours->>'owner_id')::uuid is distinct from actor then
      raise exception 'Choose one of your own event assets to offer.' using errcode = '42501';
    end if;
  end if;

  update public.event_asset_exchange_offers set
    offered_asset = ours, requested_asset = theirs,
    offered_by = (ours->>'owner_id')::uuid, recipient_id = (theirs->>'owner_id')::uuid,
    ours_notes = nullif(btrim(p_ours_notes), ''), theirs_notes = nullif(btrim(p_theirs_notes), ''),
    status = 'proposed', offer_revision = current_offer.offer_revision + 1
  where id = current_offer.id;
end;
$$;

revoke all on function public.create_event_asset_exchange_offer(uuid, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_event_asset_exchange_offer(uuid, text, text, text, text, text, text) to authenticated;
revoke all on function public.edit_worksheet_exchange_offer(uuid, integer, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.edit_worksheet_exchange_offer(uuid, integer, text, text, text, text, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
