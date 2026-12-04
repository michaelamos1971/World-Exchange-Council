-- World Exchange Council: run once in the Supabase SQL Editor.
begin;

create extension if not exists pgcrypto with schema extensions;

create or replace function public.admin_create_user(
  p_full_name text,
  p_email text,
  p_password text,
  p_role text default 'member',
  p_mobile_phone text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_id uuid := pg_catalog.gen_random_uuid();
  v_name text := pg_catalog.btrim(p_full_name);
  v_email text := pg_catalog.lower(pg_catalog.btrim(p_email));
  v_phone text := nullif(pg_catalog.btrim(p_mobile_phone), '');
  v_crypto_schema text;
  v_hash text;
  v_now timestamptz := pg_catalog.now();
begin
  if v_caller is null or not exists (
    select 1 from public.user_roles r
    join public.profiles p on p.id = r.user_id
    where r.user_id = v_caller and r.role = 'admin' and p.is_active is true
  ) then
    raise exception 'An active administrator account is required.' using errcode = '42501';
  end if;

  if v_name is null or char_length(v_name) not between 1 and 200 then
    raise exception 'Enter a full name of 1–200 characters.' using errcode = '22023';
  end if;
  if v_email is null or char_length(v_email) > 254
      or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;
  if p_password is null or char_length(p_password) < 12
      or octet_length(p_password) > 72 or p_password !~ '[^[:space:]]' then
    raise exception 'Use at least 12 characters and no more than 72 bytes for the password.' using errcode = '22023';
  end if;
  if p_role is null or p_role not in ('member', 'admin') then
    raise exception 'Choose Member or Administrator.' using errcode = '22023';
  end if;
  if char_length(v_phone) > 40 then
    raise exception 'Phone numbers must be 40 characters or fewer.' using errcode = '22023';
  end if;

  if exists (select 1 from auth.users u where pg_catalog.lower(u.email) = v_email) then
    raise exception 'A user with this email already exists.' using errcode = '23505';
  end if;

  -- pgcrypto can be installed in different schemas on older projects.
  select n.nspname into strict v_crypto_schema
  from pg_catalog.pg_extension e
  join pg_catalog.pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pgcrypto';
  execute pg_catalog.format('select %1$I.crypt($1, %1$I.gen_salt(''bf'', 10))', v_crypto_schema)
    into v_hash using p_password;

  begin
    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new,
      email_change_token_current, reauthentication_token
    ) values (
      v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      v_email, v_hash, v_now,
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', v_name, 'sub', v_id::text, 'email', v_email,
        'email_verified', true, 'phone_verified', false),
      v_now, v_now, '', '', '', '', '', ''
    );

    insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
    values (v_id::text, v_id, jsonb_build_object('sub', v_id::text, 'email', v_email,
      'email_verified', true, 'phone_verified', false), 'email', v_now, v_now);
  exception when unique_violation then
    if exists (select 1 from auth.users u where pg_catalog.lower(u.email) = v_email) then
      raise exception 'A user with this email already exists.' using errcode = '23505';
    end if;
    raise;
  end;

  insert into public.profiles (id, full_name, mobile_phone, is_active, updated_at)
  values (v_id, v_name, v_phone, true, v_now)
  on conflict (id) do update set full_name = excluded.full_name,
    mobile_phone = excluded.mobile_phone, is_active = true, updated_at = excluded.updated_at;

  insert into public.user_roles (user_id, role)
  values (v_id, p_role::public.app_role)
  on conflict (user_id) do update set role = excluded.role;

  return jsonb_build_object(
    'id', v_id, 'email', v_email, 'fullName', v_name, 'mobilePhone', coalesce(v_phone, ''),
    'role', p_role, 'isActive', true, 'createdAt', v_now,
    'addressLine1', '', 'addressLine2', '', 'city', '', 'state', '', 'postalCode', '',
    'officePhone', '', 'website', ''
  );
end;
$$;

revoke all on function public.admin_create_user(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_create_user(text, text, text, text, text)
  to authenticated;

notify pgrst, 'reload schema';
commit;
