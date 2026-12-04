-- World Exchange Council: run once in the Supabase SQL Editor.
begin;

create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_reference record;
  v_has_records boolean;
begin
  if not exists (
    select 1 from public.user_roles r
    join public.profiles p on p.id = r.user_id
    where r.user_id = v_caller and r.role = 'admin' and p.is_active
  ) then
    raise exception 'An active administrator account is required.' using errcode = '42501';
  end if;

  if p_user_id is null or p_user_id = v_caller then
    raise exception 'Select another user. You cannot delete your own account.' using errcode = '22023';
  end if;

  -- Serialize account deletions so two administrators cannot delete each other.
  perform pg_catalog.pg_advisory_xact_lock(427182011);
  perform 1 from public.user_roles r
    join public.profiles p on p.id = r.user_id
    where r.user_id = v_caller and r.role = 'admin' and p.is_active
    for share of p, r;
  if not found then
    raise exception 'An active administrator account is required.' using errcode = '42501';
  end if;

  perform 1 from auth.users where id = p_user_id for update;
  if not found then
    raise exception 'This user no longer exists. Refresh the user list.' using errcode = 'P0002';
  end if;
  perform 1 from public.profiles where id = p_user_id for update;

  -- Preserve app records, including those whose foreign keys would cascade.
  -- Skip the account's own directory profile and role.
  for v_reference in
    select n.nspname, t.relname, a.attname
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_class t on t.oid = c.conrelid
    join pg_catalog.pg_namespace n on n.oid = t.relnamespace
    join pg_catalog.pg_attribute a
      on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    join pg_catalog.pg_attribute target
      on target.attrelid = c.confrelid and target.attnum = c.confkey[1]
    where c.contype = 'f'
      and c.confrelid in ('public.profiles'::regclass, 'auth.users'::regclass)
      and n.nspname = 'public'
      and target.attname = 'id'
      and pg_catalog.cardinality(c.conkey) = 1
      and c.conrelid not in ('public.profiles'::regclass, 'public.user_roles'::regclass)
  loop
    execute pg_catalog.format(
      'select exists (select 1 from %I.%I where %I = $1)',
      v_reference.nspname, v_reference.relname, v_reference.attname
    ) into v_has_records using p_user_id;
    if v_has_records then
      raise exception 'This user has linked records. Set the account to Inactive to keep those records.'
        using errcode = '23503';
    end if;
  end loop;

  begin
    delete from auth.users where id = p_user_id;
  exception when foreign_key_violation then
    raise exception 'This user has linked records. Set the account to Inactive to keep those records.'
      using errcode = '23503';
  end;
end;
$$;

revoke all on function public.admin_delete_user(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
