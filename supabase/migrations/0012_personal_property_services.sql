create table if not exists public.personal_property_service_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  value numeric(14,2) not null check (value > 0),
  resource_type text not null check (resource_type in ('personal_property', 'service')),
  notes text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists personal_property_service_entries_user_id_idx
  on public.personal_property_service_entries(user_id);

alter table public.personal_property_service_entries enable row level security;

drop policy if exists "Admins can view personal property and services" on public.personal_property_service_entries;
create policy "Admins can view personal property and services"
  on public.personal_property_service_entries for select
  using (public.is_admin());

drop policy if exists "Admins can add personal property and services" on public.personal_property_service_entries;
create policy "Admins can add personal property and services"
  on public.personal_property_service_entries for insert
  with check (public.is_admin() and created_by = auth.uid());

drop policy if exists "Admins can update personal property and services" on public.personal_property_service_entries;
create policy "Admins can update personal property and services"
  on public.personal_property_service_entries for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete personal property and services" on public.personal_property_service_entries;
create policy "Admins can delete personal property and services"
  on public.personal_property_service_entries for delete
  using (public.is_admin());
