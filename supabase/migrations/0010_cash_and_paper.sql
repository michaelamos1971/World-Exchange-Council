create table if not exists public.cash_paper_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  instrument text not null check (instrument in ('cash', 'paper')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists cash_paper_entries_user_idx
  on public.cash_paper_entries(user_id);

alter table public.cash_paper_entries enable row level security;

drop policy if exists cash_paper_entries_admin_select on public.cash_paper_entries;
drop policy if exists cash_paper_entries_admin_insert on public.cash_paper_entries;
drop policy if exists cash_paper_entries_admin_update on public.cash_paper_entries;
drop policy if exists cash_paper_entries_admin_delete on public.cash_paper_entries;

create policy cash_paper_entries_admin_select
  on public.cash_paper_entries for select
  using (public.is_admin());

create policy cash_paper_entries_admin_insert
  on public.cash_paper_entries for insert
  with check (public.is_admin() and created_by = auth.uid());

create policy cash_paper_entries_admin_update
  on public.cash_paper_entries for update
  using (public.is_admin())
  with check (public.is_admin());

create policy cash_paper_entries_admin_delete
  on public.cash_paper_entries for delete
  using (public.is_admin());
