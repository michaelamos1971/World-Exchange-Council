alter table public.properties
  add column if not exists rent_amount numeric(14,2) check (rent_amount >= 0),
  add column if not exists rent_period text not null default 'monthly' check (rent_period in ('monthly', 'annual')),
  add column if not exists bedroom_count numeric(6,1) check (bedroom_count >= 0),
  add column if not exists bathroom_count numeric(6,1) check (bathroom_count >= 0);

alter table public.properties
  alter column acreage type numeric(14,2) using round(acreage, 2);
