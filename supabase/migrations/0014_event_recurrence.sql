-- Recurring event series. Each occurrence remains an independent event so it
-- can have its own registration, attendance, properties, and Zander board.

alter table public.events
  add column if not exists recurrence_series_id uuid,
  add column if not exists recurrence_frequency text check (recurrence_frequency in ('weekly', 'monthly')),
  add column if not exists recurrence_day_of_week smallint check (recurrence_day_of_week between 0 and 6),
  add column if not exists recurrence_week_of_month smallint check (recurrence_week_of_month in (-1, 1, 2, 3, 4, 5)),
  add column if not exists recurrence_ends_on date,
  add column if not exists recurrence_sequence integer check (recurrence_sequence is null or recurrence_sequence > 0);

create index if not exists events_recurrence_series_id_idx
  on public.events (recurrence_series_id, recurrence_sequence)
  where recurrence_series_id is not null;

comment on column public.events.recurrence_day_of_week is 'JavaScript weekday number: Sunday 0 through Saturday 6.';
comment on column public.events.recurrence_week_of_month is 'Monthly ordinal: 1 through 5, or -1 for the last occurrence.';
