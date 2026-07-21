alter table public.properties
  add column if not exists motivation smallint check (motivation between 1 and 10);
