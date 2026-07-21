alter table public.properties
  add column if not exists roll_up_door_count integer check (roll_up_door_count >= 0);
