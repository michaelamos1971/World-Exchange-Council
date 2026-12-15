-- Keep existing Zander boards and permit additional boards per event.
begin;

alter table public.zander_boards add column if not exists board_name text not null default 'Zander board 1';
alter table public.zander_boards drop constraint if exists zander_boards_event_id_key;
alter table public.zander_boards drop constraint if exists zander_boards_board_name_valid;
alter table public.zander_boards add constraint zander_boards_board_name_valid
  check (char_length(btrim(board_name)) between 1 and 80);

create unique index if not exists zander_boards_event_name_unique
  on public.zander_boards (event_id, lower(btrim(board_name)));

drop policy if exists boards_admin_write on public.zander_boards;
create policy boards_admin_write on public.zander_boards for all
  using (public.is_admin() and exists (
    select 1 from public.profiles where id = auth.uid() and is_active
  ))
  with check (public.is_admin() and exists (
    select 1 from public.profiles where id = auth.uid() and is_active
  ));

notify pgrst, 'reload schema';
commit;
