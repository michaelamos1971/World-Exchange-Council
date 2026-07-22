-- Create property exchange offers through a validated, transactional function.
-- This avoids relying on browser-supplied ownership fields while preserving RLS.

create or replace function public.create_property_exchange_offer(
  p_recipient_id uuid,
  p_offered_property_id uuid,
  p_requested_property_id uuid,
  p_ours_notes text default null,
  p_theirs_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  offered_property public.properties%rowtype;
  requested_property public.properties%rowtype;
  created_offer public.property_exchange_offers%rowtype;
begin
  if current_user_id is null then
    raise exception 'You must be signed in to send an exchange offer.';
  end if;

  if p_recipient_id is null or p_recipient_id = current_user_id then
    raise exception 'Choose another council member for this exchange offer.';
  end if;

  select * into offered_property
  from public.properties
  where id = p_offered_property_id
    and owner_id = current_user_id;

  if not found then
    raise exception 'The offered property is not registered to your account.';
  end if;

  select property.* into requested_property
  from public.properties property
  join public.profiles owner on owner.id = property.owner_id
  where property.id = p_requested_property_id
    and property.owner_id = p_recipient_id
    and property.status <> 'inactive'::public.property_status
    and owner.is_active;

  if not found then
    raise exception 'The requested property is not available for the selected council member.';
  end if;

  insert into public.property_exchange_offers (
    initiated_by,
    recipient_id,
    offered_property_id,
    requested_property_id,
    ours_value,
    ours_debt,
    theirs_value,
    theirs_debt,
    ours_notes,
    theirs_notes
  ) values (
    current_user_id,
    p_recipient_id,
    offered_property.id,
    requested_property.id,
    offered_property.market_value,
    offered_property.debt,
    requested_property.market_value,
    requested_property.debt,
    nullif(trim(p_ours_notes), ''),
    nullif(trim(p_theirs_notes), '')
  )
  returning * into created_offer;

  return to_jsonb(created_offer);
end;
$$;

revoke all on function public.create_property_exchange_offer(uuid, uuid, uuid, text, text) from public;
grant execute on function public.create_property_exchange_offer(uuid, uuid, uuid, text, text) to authenticated;

