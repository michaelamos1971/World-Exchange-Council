-- Display the participant's current name and number only within that event.
begin;

create or replace function public.get_event_participant_labels(p_event_id uuid)
returns table (user_id uuid, full_name text, participant_number integer)
language sql stable security definer set search_path = ''
as $$
  select r.user_id, p.full_name, r.participant_number
  from public.event_registrations r
  join public.profiles p on p.id = r.user_id
  where r.event_id = p_event_id
    and exists (select 1 from public.profiles viewer where viewer.id = auth.uid() and viewer.is_active)
    and (
      public.is_admin() or r.user_id = auth.uid()
      or (
        public.is_registered_for(p_event_id) and (
          exists (select 1 from public.cash_paper_entries e where e.event_id = r.event_id and e.user_id = r.user_id)
          or exists (select 1 from public.have_want_entries e where e.event_id = r.event_id and e.user_id = r.user_id)
          or exists (select 1 from public.personal_property_service_entries e where e.event_id = r.event_id and e.user_id = r.user_id)
        )
      )
    )
  order by r.participant_number, r.user_id;
$$;

revoke all on function public.get_event_participant_labels(uuid) from public, anon, authenticated;
grant execute on function public.get_event_participant_labels(uuid) to authenticated;

-- Keep the existing Zander result shape and contact visibility.
create or replace function public.get_zander_event_properties(p_event_id uuid)
returns table (
  event_property_id uuid, property_id uuid, display_code text, title text,
  market_value numeric, debt numeric, owner_name text
)
language sql stable security definer set search_path = ''
as $$
  select ep.id, property.id, ep.display_code, property.title, property.market_value, property.debt,
    case when public.is_admin() or property.owner_id = auth.uid() then
      case when r.participant_number is null then owner.full_name
        else r.participant_number::text || ' · ' || owner.full_name end
    end
  from public.event_properties ep
  join public.properties property on property.id = ep.property_id
  left join public.profiles owner on owner.id = property.owner_id
  left join public.event_registrations r on r.event_id = ep.event_id and r.user_id = property.owner_id
  where ep.event_id = p_event_id
    and ep.removed_at is null
    and exists (select 1 from public.profiles viewer where viewer.id = auth.uid() and viewer.is_active)
    and (public.is_admin() or public.is_registered_for(p_event_id))
  order by ep.display_code, ep.id;
$$;

notify pgrst, 'reload schema';
commit;
