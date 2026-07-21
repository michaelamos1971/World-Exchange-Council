create or replace function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  full_name text,
  address_line_1 text,
  address_line_2 text,
  city text,
  state text,
  postal_code text,
  office_phone text,
  mobile_phone text,
  website text,
  is_active boolean,
  role public.app_role,
  created_at timestamptz
)
language sql
security definer
stable
set search_path = public, auth
as $$
  select
    p.id,
    u.email::text,
    p.full_name,
    p.address_line_1,
    p.address_line_2,
    p.city,
    p.state,
    p.postal_code,
    p.office_phone,
    p.mobile_phone,
    p.website,
    p.is_active,
    coalesce(r.role, 'member'::public.app_role),
    p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.user_roles r on r.user_id = p.id
  where public.is_admin()
  order by p.full_name;
$$;

revoke all on function public.admin_list_users() from public;
grant execute on function public.admin_list_users() to authenticated;
