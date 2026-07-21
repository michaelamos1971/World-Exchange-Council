create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  assigned_role public.app_role;
begin
  assigned_role := case
    when exists (select 1 from public.user_roles) then 'member'::public.app_role
    else 'admin'::public.app_role
  end;

  insert into public.profiles (id, full_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, assigned_role)
  on conflict (user_id) do nothing;

  return new;
end;
$$;
