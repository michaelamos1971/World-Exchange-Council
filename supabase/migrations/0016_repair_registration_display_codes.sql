-- Repair registrations created before participant numbers were assigned.
-- A participant number is required to generate event property codes such as 1A.

with event_maximums as (
  select event_id, coalesce(max(participant_number), 0) as maximum_participant_number
  from public.event_registrations
  group by event_id
), numbered_registrations as (
  select
    registration.id,
    coalesce(event_maximums.maximum_participant_number, 0)
      + row_number() over (
          partition by registration.event_id
          order by registration.created_at, registration.id
        ) as participant_number
  from public.event_registrations registration
  left join event_maximums on event_maximums.event_id = registration.event_id
  where registration.participant_number is null
)
update public.event_registrations registration
set participant_number = numbered.participant_number,
    updated_at = now()
from numbered_registrations numbered
where registration.id = numbered.id;

alter table public.event_registrations
  alter column participant_number set not null;

create or replace function public.register_for_event(
  target_event uuid,
  selected_property_ids uuid[] default '{}'::uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  event_row public.events%rowtype;
  registration_row public.event_registrations%rowtype;
  property_row public.properties%rowtype;
  next_participant_number integer;
  property_position integer;
begin
  if current_user_id is null then
    raise exception 'You must be signed in to register.';
  end if;

  select * into event_row
  from public.events
  where id = target_event and status = 'published'
  for update;

  if not found then
    raise exception 'This event is not available for registration.';
  end if;

  select * into registration_row
  from public.event_registrations
  where event_id = target_event and user_id = current_user_id
  for update;

  if found then
    -- Older registrations may predate participant numbering. Repair them before
    -- generating display codes so the code can never be null.
    if registration_row.participant_number is null then
      select coalesce(max(participant_number), 0) + 1
      into next_participant_number
      from public.event_registrations
      where event_id = target_event;

      update public.event_registrations
      set participant_number = next_participant_number,
          updated_at = now()
      where id = registration_row.id
      returning * into registration_row;
    end if;

    if registration_row.status = 'cancelled' then
      if (
        select count(*)
        from public.event_registrations
        where event_id = target_event
          and status in ('pending_payment', 'registered', 'attended')
      ) >= event_row.capacity then
        raise exception 'This event has reached capacity.';
      end if;

      update public.event_registrations
      set status = case
          when event_row.cost = 0 or registration_row.amount_paid >= event_row.cost then 'registered'::public.registration_status
          else 'pending_payment'::public.registration_status
        end,
        amount_due = event_row.cost,
        registered_at = case
          when event_row.cost = 0 or registration_row.amount_paid >= event_row.cost then now()
          else null
        end,
        cancelled_at = null,
        updated_at = now()
      where id = registration_row.id
      returning * into registration_row;
    end if;
  else
    if (
      select count(*)
      from public.event_registrations
      where event_id = target_event
        and status in ('pending_payment', 'registered', 'attended')
    ) >= event_row.capacity then
      raise exception 'This event has reached capacity.';
    end if;

    select coalesce(max(participant_number), 0) + 1
    into next_participant_number
    from public.event_registrations
    where event_id = target_event;

    insert into public.event_registrations (
      event_id, user_id, participant_number, status, amount_due,
      registered_at, confirmation_sent_at
    ) values (
      target_event,
      current_user_id,
      next_participant_number,
      case when event_row.cost = 0 then 'registered'::public.registration_status else 'pending_payment'::public.registration_status end,
      event_row.cost,
      case when event_row.cost = 0 then now() else null end,
      null
    )
    returning * into registration_row;
  end if;

  delete from public.event_properties
  where registration_id = registration_row.id;

  for property_position in 1..coalesce(array_length(selected_property_ids, 1), 0) loop
    select * into property_row
    from public.properties
    where id = selected_property_ids[property_position]
      and owner_id = current_user_id;

    if not found then
      raise exception 'A selected property is not registered to your account.';
    end if;

    insert into public.event_properties (
      registration_id, event_id, property_id, property_sequence,
      display_code, property_snapshot, is_available
    ) values (
      registration_row.id,
      target_event,
      property_row.id,
      property_position,
      registration_row.participant_number::text || chr(64 + property_position),
      to_jsonb(property_row),
      true
    );
  end loop;

  return to_jsonb(registration_row);
end;
$$;

revoke all on function public.register_for_event(uuid, uuid[]) from public;
grant execute on function public.register_for_event(uuid, uuid[]) to authenticated;

