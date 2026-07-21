alter table public.properties
  add column if not exists control_type text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'properties_control_type_check'
      and conrelid = 'public.properties'::regclass
  ) then
    alter table public.properties
      add constraint properties_control_type_check
      check (control_type in ('owner', 'listed', 'option', 'proposed_exchange', 'no_control'));
  end if;
end
$$;

comment on column public.properties.control_type is
  'The member relationship to the property: owner, listed, option, proposed exchange, or no control.';
