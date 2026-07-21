alter table public.cash_paper_entries
  add column if not exists notes text;
