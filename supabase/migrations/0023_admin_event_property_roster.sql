-- Apply after 0022_register_property_for_event.sql.
begin;

-- Keep the original row for any offer or board record that references it.
alter table public.event_properties add column if not exists removed_at timestamptz;

drop policy if exists event_properties_registered_select on public.event_properties;
create policy event_properties_registered_select on public.event_properties
for select using (
  removed_at is null and (
    public.is_admin()
    or public.is_registered_for(event_id)
    or exists (
      select 1 from public.event_registrations registration
      where registration.id = event_properties.registration_id
        and registration.user_id = auth.uid()
    )
  )
);

create or replace function public.admin_remove_event_properties(
  p_event_id uuid,
  p_property_id uuid default null,
  p_remove_all boolean default false
)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_removed uuid[];
begin
  if not public.is_admin() or not exists (
    select 1 from public.profiles where id = auth.uid() and is_active
  ) then
    raise exception 'An active administrator account is required.' using errcode = '42501';
  end if;

  if p_remove_all is null or p_remove_all <> (p_property_id is null) then
    raise exception 'Select one property or explicitly select Remove all.' using errcode = '22023';
  end if;

  -- Serialize with both the member and administrator add workflows.
  perform 1 from public.events where id = p_event_id and not is_external for update;
  if not found then
    raise exception 'Select a council meeting or event.' using errcode = '22023';
  end if;

  with removed as (
    update public.event_properties
    set removed_at = now()
    where event_id = p_event_id
      and removed_at is null
      and (p_remove_all or property_id = p_property_id)
    returning property_id
  )
  select coalesce(array_agg(property_id), '{}'::uuid[]) into v_removed from removed;

  return v_removed;
end;
$$;

revoke all on function public.admin_remove_event_properties(uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.admin_remove_event_properties(uuid, uuid, boolean)
  to authenticated;

create or replace function public.register_property_for_event(p_property_id uuid, p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_admin boolean;
  v_event public.events%rowtype;
  v_property public.properties%rowtype;
  v_registration public.event_registrations%rowtype;
  v_position integer;
  v_code text;
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles where id = v_user_id and is_active
  ) then
    raise exception 'An active council account is required.' using errcode = '42501';
  end if;
  v_admin := public.is_admin();

  -- Share the event lock used by the calendar registration function.
  select * into v_event from public.events where id = p_event_id for update;
  if not found or v_event.is_external
      or (not v_admin and v_event.status not in ('published', 'completed')) then
    raise exception 'This meeting or event does not accept property registrations.';
  end if;

  select * into v_property from public.properties where id = p_property_id for share;
  if not found or (not v_admin and v_property.owner_id <> v_user_id) then
    raise exception 'You can only register your own properties.' using errcode = '42501';
  end if;

  select * into v_registration from public.event_registrations
    where event_id = p_event_id and user_id = v_property.owner_id
      and status in ('registered', 'attended')
    for update;
  if not found and not v_admin then
    raise exception 'Confirm your attendance for this meeting or event before registering a property.'
      using errcode = '42501';
  end if;

  if exists (
    select 1 from public.event_properties where event_id = p_event_id and property_id = p_property_id
  ) then
    update public.event_properties set removed_at = null
      where event_id = p_event_id and property_id = p_property_id and removed_at is not null;
    return;
  end if;

  if v_registration.id is null then
    select coalesce(max(property_sequence), 0) + 1 into v_position
      from public.event_properties where event_id = p_event_id and registration_id is null;
    v_code := 'P' || v_position;
  else
    select coalesce(max(property_sequence), 0) + 1 into v_position
      from public.event_properties where registration_id = v_registration.id;
    v_code := v_registration.participant_number::text ||
      case when v_position <= 26 then chr(64 + v_position) else '-' || v_position end;
  end if;

  insert into public.event_properties (
    registration_id, event_id, property_id, property_sequence, display_code, property_snapshot
  ) values (
    v_registration.id, p_event_id, p_property_id, v_position, v_code, to_jsonb(v_property)
  );
end;
$$;

revoke all on function public.register_property_for_event(uuid, uuid) from public, anon, authenticated;
grant execute on function public.register_property_for_event(uuid, uuid) to authenticated;


-- Reuse an administrator-added row if its owner later selects it in the calendar.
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
  selected_property_id uuid;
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

  -- Keep existing rows and their codes when the owner keeps a property selected.
  update public.event_properties set removed_at = now()
  where registration_id = registration_row.id and removed_at is null
    and not (property_id = any(coalesce(array_remove(selected_property_ids, null), '{}'::uuid[])));

  foreach selected_property_id in array coalesce(selected_property_ids, '{}'::uuid[]) loop
    select * into property_row
    from public.properties
    where id = selected_property_id and owner_id = current_user_id;

    if not found then
      raise exception 'A selected property is not registered to your account.';
    end if;

    if exists (
      select 1 from public.event_properties
      where registration_id = registration_row.id and property_id = selected_property_id
    ) then
      update public.event_properties set removed_at = null
        where registration_id = registration_row.id and property_id = selected_property_id
          and removed_at is not null;
      continue;
    end if;

    select coalesce(max(property_sequence), 0) + 1 into property_position
      from public.event_properties where registration_id = registration_row.id;

    insert into public.event_properties (
      registration_id, event_id, property_id, property_sequence,
      display_code, property_snapshot, is_available
    ) values (
      registration_row.id, target_event, property_row.id, property_position,
      registration_row.participant_number::text ||
        case when property_position <= 26 then chr(64 + property_position) else '-' || property_position end,
      to_jsonb(property_row), true
    )
    on conflict (event_id, property_id) do update
      set registration_id = excluded.registration_id,
          property_sequence = excluded.property_sequence,
          display_code = excluded.display_code,
          property_snapshot = excluded.property_snapshot,
          removed_at = null
      where event_properties.registration_id is null;
  end loop;

  return to_jsonb(registration_row);
end;
$$;

notify pgrst, 'reload schema';
commit;
