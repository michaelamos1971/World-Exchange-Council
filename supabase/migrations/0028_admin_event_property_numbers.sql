-- Admin event numbers and sequential property labels. Apply after 0027.
begin;

create or replace function public.event_property_letter(p_position integer)
returns text language plpgsql immutable strict set search_path = ''
as $$
declare
  v_position integer := p_position;
  v_suffix text := '';
begin
  while v_position > 0 loop
    v_position := v_position - 1;
    v_suffix := chr(65 + v_position % 26) || v_suffix;
    v_position := v_position / 26;
  end loop;
  return v_suffix;
end;
$$;

create or replace function public.sync_event_member_property_codes(p_registration_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_registration public.event_registrations%rowtype;
  v_property_ids uuid[];
begin
  select * into v_registration from public.event_registrations where id = p_registration_id;
  if not found or v_registration.status not in ('pending_payment', 'registered', 'attended') then return; end if;

  -- Shared with existing add, remove, and member registration operations.
  perform 1 from public.events where id = v_registration.event_id for update;
  select * into v_registration from public.event_registrations where id = p_registration_id;
  if not found or v_registration.status not in ('pending_payment', 'registered', 'attended') then return; end if;

  select array_agg(ep.id order by ep.removed_at is not null, ep.registration_id is null,
    ep.property_sequence, ep.created_at, ep.id)
  into v_property_ids
  from public.event_properties ep
  join public.properties property on property.id = ep.property_id
  where ep.event_id = v_registration.event_id and property.owner_id = v_registration.user_id
    and (ep.registration_id is null or ep.registration_id = v_registration.id);

  if not exists (
    select 1 from unnest(v_property_ids) with ordinality as ranked(property_row_id, position)
    join public.event_properties ep on ep.id = ranked.property_row_id
    where ep.registration_id is distinct from v_registration.id
      or ep.property_sequence <> ranked.position
      or ep.display_code <> v_registration.participant_number::text || public.event_property_letter(ranked.position::integer)
  ) then return; end if;

  -- Clear both unique keys before reassigning positions. Property row IDs and
  -- references from offers and the Zander board stay intact.
  update public.event_properties
    set registration_id = null, display_code = '~' || id::text
    where id = any(v_property_ids);

  update public.event_properties ep
    set registration_id = v_registration.id, property_sequence = ranked.position::integer,
        display_code = v_registration.participant_number::text || public.event_property_letter(ranked.position::integer)
    from unnest(v_property_ids) with ordinality as ranked(property_row_id, position)
    where ep.id = ranked.property_row_id;
end;
$$;

create or replace function public.refresh_property_codes_after_registration()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform public.sync_event_member_property_codes(new.id);
  return null;
end;
$$;

create or replace function public.refresh_property_codes_after_property_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_registration_id uuid;
begin
  select registration.id into v_registration_id
  from public.event_registrations registration
  join public.properties property on property.owner_id = registration.user_id
  where property.id = new.property_id and registration.event_id = new.event_id
    and registration.status in ('pending_payment', 'registered', 'attended');

  if v_registration_id is not null then
    perform public.sync_event_member_property_codes(v_registration_id);
  end if;
  return null;
end;
$$;

-- Direct API writes cannot choose a number. The checked registration functions
-- write as the database owner; ordinary cancellation only changes status.
create or replace function public.require_checked_event_number_write()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    raise exception 'Use Event operations or the registration form to assign an event number.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists wec_require_checked_event_number_write on public.event_registrations;
create trigger wec_require_checked_event_number_write
  before insert or update of participant_number on public.event_registrations
  for each row execute function public.require_checked_event_number_write();


-- Run after the whole registration operation, which can update multiple properties.
drop trigger if exists wec_refresh_codes_after_registration on public.event_registrations;
create constraint trigger wec_refresh_codes_after_registration
  after insert or update of status, participant_number on public.event_registrations
  deferrable initially deferred for each row
  execute function public.refresh_property_codes_after_registration();

drop trigger if exists wec_refresh_codes_after_property_change on public.event_properties;
create constraint trigger wec_refresh_codes_after_property_change
  after insert or update of removed_at on public.event_properties
  deferrable initially deferred for each row
  execute function public.refresh_property_codes_after_property_change();

create or replace function public.admin_set_event_member_number(
  p_event_id uuid, p_registration_id uuid, p_number integer
)
returns text[] language plpgsql security definer set search_path = ''
as $$
declare
  v_codes text[];
begin
  if not public.is_admin() or not exists (
    select 1 from public.profiles where id = auth.uid() and is_active
  ) then
    raise exception 'An active administrator account is required.' using errcode = '42501';
  end if;
  if p_number is null or p_number not between 1 and 999999 then
    raise exception 'Enter a whole event number from 1 to 999999.' using errcode = '22023';
  end if;

  perform 1 from public.events where id = p_event_id and not is_external for update;
  if not found then
    raise exception 'Choose a council meeting or event.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.event_registrations
    where event_id = p_event_id and participant_number = p_number and id <> p_registration_id
  ) then
    raise exception 'This event number is already assigned. Choose a different number.' using errcode = '23505';
  end if;

  update public.event_registrations set participant_number = p_number, updated_at = now()
    where id = p_registration_id and event_id = p_event_id
      and status in ('pending_payment', 'registered', 'attended');
  if not found then
    raise exception 'Select an active registration for this event.' using errcode = '22023';
  end if;

  perform public.sync_event_member_property_codes(p_registration_id);
  select coalesce(array_agg(display_code order by property_sequence), '{}'::text[])
    into v_codes from public.event_properties
    where registration_id = p_registration_id and removed_at is null;
  return v_codes;
end;
$$;

revoke all on function public.event_property_letter(integer) from public, anon, authenticated;
revoke all on function public.sync_event_member_property_codes(uuid) from public, anon, authenticated;
revoke all on function public.refresh_property_codes_after_registration() from public, anon, authenticated;
revoke all on function public.refresh_property_codes_after_property_change() from public, anon, authenticated;
revoke all on function public.admin_set_event_member_number(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.admin_set_event_member_number(uuid, uuid, integer) to authenticated;

-- Bring existing event registrations into the same convention.
do $$
declare item record;
begin
  for item in
    select registration.id from public.event_registrations registration
    where registration.status in ('pending_payment', 'registered', 'attended')
    order by registration.event_id, registration.participant_number
  loop
    perform public.sync_event_member_property_codes(item.id);
  end loop;
end;
$$;

notify pgrst, 'reload schema';
commit;
