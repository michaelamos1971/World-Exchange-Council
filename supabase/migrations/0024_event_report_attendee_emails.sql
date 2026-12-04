-- Enable the admin-only Bcc list for a selected council event.
begin;

create or replace function public.admin_event_attendee_emails(p_event_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_emails text[];
begin
  if not public.is_admin() or not exists (
    select 1 from public.profiles where id = auth.uid() and is_active
  ) then
    raise exception 'An active administrator account is required.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.events where id = p_event_id and not is_external) then
    raise exception 'Choose a council meeting or event.' using errcode = '22023';
  end if;

  select coalesce(array_agg(email order by email), '{}'::text[]) into v_emails
    from (
      select distinct lower(btrim(u.email)) as email
      from public.event_registrations r
      join auth.users u on u.id = r.user_id
      where r.event_id = p_event_id
        and r.status in ('registered', 'attended')
        and nullif(btrim(u.email), '') is not null
    ) confirmed;
  return v_emails;
end;
$$;

revoke all on function public.admin_event_attendee_emails(uuid) from public, anon, authenticated;
grant execute on function public.admin_event_attendee_emails(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
