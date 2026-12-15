-- Register an existing council user from Administration > Event operations.
begin;

create or replace function public.admin_register_event_member(p_event_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.events%rowtype;
  v_registration public.event_registrations%rowtype;
  v_name text;
  v_count integer;
  v_number integer;
  v_status public.registration_status;
  v_already_registered boolean;
begin
  if not public.is_admin() or not exists (
    select 1 from public.profiles where id = auth.uid() and is_active
  ) then
    raise exception 'An active administrator account is required.' using errcode = '42501';
  end if;

  -- Use the same lock as self-registration so capacity and numbering stay consistent.
  select * into v_event from public.events
    where id = p_event_id and status = 'published' and not is_external
    for update;
  if not found then
    raise exception 'This meeting or event is closed to registration.' using errcode = '22023';
  end if;

  select full_name into v_name from public.profiles where id = p_user_id and is_active for share;
  if not found then
    raise exception 'Select an active council member.' using errcode = '22023';
  end if;

  select * into v_registration from public.event_registrations
    where event_id = p_event_id and user_id = p_user_id for update;

  select count(*) into v_count from public.event_registrations
    where event_id = p_event_id and status in ('pending_payment', 'registered', 'attended');

  v_already_registered := v_registration.id is not null and v_registration.status <> 'cancelled';
  if not v_already_registered then
    if v_count >= v_event.capacity then
      raise exception 'This meeting or event has reached capacity.' using errcode = '22023';
    end if;

    v_status := case
      when coalesce(v_registration.amount_paid, 0) >= v_event.cost then 'registered'::public.registration_status
      else 'pending_payment'::public.registration_status
    end;
    v_number := v_registration.participant_number;

    if v_number is null then
      select coalesce(max(participant_number), 0) + 1 into v_number
        from public.event_registrations where event_id = p_event_id;
    end if;

    if v_registration.id is null then
      insert into public.event_registrations (
        event_id, user_id, participant_number, status, amount_due, registered_at
      ) values (
        p_event_id, p_user_id, v_number, v_status, v_event.cost,
        case when v_status = 'registered' then now() else null end
      ) returning * into v_registration;
    else
      update public.event_registrations
      set participant_number = v_number, status = v_status, amount_due = v_event.cost,
          registered_at = case when v_status = 'registered' then now() else null end,
          cancelled_at = null, updated_at = now()
      where id = v_registration.id returning * into v_registration;
    end if;
    v_count := v_count + 1;
  end if;

  return jsonb_build_object(
    'registration', to_jsonb(v_registration) || jsonb_build_object('profile', jsonb_build_object('full_name', v_name)),
    'registeredCount', v_count,
    'alreadyRegistered', v_already_registered
  );
end;
$$;

revoke all on function public.admin_register_event_member(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_register_event_member(uuid, uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
