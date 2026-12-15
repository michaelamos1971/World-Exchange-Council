-- Read current portfolio data for the properties registered at an event.
begin;

create or replace function public.get_zander_event_properties(p_event_id uuid)
returns table (
  event_property_id uuid,
  property_id uuid,
  display_code text,
  title text,
  market_value numeric,
  debt numeric,
  owner_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select ep.id, property.id, ep.display_code, property.title, property.market_value, property.debt,
    case when public.is_admin() or property.owner_id = auth.uid() then owner.full_name end
  from public.event_properties ep
  join public.properties property on property.id = ep.property_id
  left join public.profiles owner on owner.id = property.owner_id
  where ep.event_id = p_event_id
    and ep.removed_at is null
    and exists (select 1 from public.profiles viewer where viewer.id = auth.uid() and viewer.is_active)
    and (public.is_admin() or public.is_registered_for(p_event_id))
  order by ep.display_code, ep.id;
$$;

revoke all on function public.get_zander_event_properties(uuid) from public, anon, authenticated;
grant execute on function public.get_zander_event_properties(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
