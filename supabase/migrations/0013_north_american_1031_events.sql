-- Publicly listed North American 1031 meetings reviewed on 2026-07-21.
-- External listings retain their organizer URL so pricing, capacity, and registration
-- can be confirmed at the source instead of being represented as WEC registrations.

alter table public.events add column if not exists source_event_key text;
alter table public.events add column if not exists source_name text;
alter table public.events add column if not exists source_url text;
alter table public.events add column if not exists time_tba boolean not null default false;
alter table public.events add column if not exists is_external boolean not null default false;

create unique index if not exists events_source_event_key_key
  on public.events (source_event_key);

with admin_user as (
  select user_id
  from public.user_roles
  where role = 'admin'
  order by created_at
  limit 1
), listed_events (
  source_event_key, kind, title, description, starts_at, ends_at,
  address_line_1, city, state, postal_code, cost, capacity,
  contact_name, contact_phone, contact_email, status,
  source_name, source_url, time_tba, is_external
) as (
  values
    (
      'na1031-fa-office-hours-20260722', 'meeting', '1031 Exchange Office Hours',
      'Online 1031 exchange office hours. Registration and final attendance details are maintained by First American Exchange Company.',
      '2026-07-22 19:00:00+00'::timestamptz, '2026-07-22 19:45:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'First American Exchange Company', '', '', 'published',
      'First American Exchange Company', 'https://www.firstexchange.com/learn/1031-exchange-webinars', false, true
    ),
    (
      'na1031-growth-webinar-20260728', 'meeting', '1031 Exchange Free Webinar',
      'Online 1031 exchange webinar. The organizer publishes a 2:00 PM Eastern / 11:00 AM Pacific start time; confirm registration details at the source.',
      '2026-07-28 18:00:00+00'::timestamptz, '2026-07-28 19:00:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'Growth 1031', '', '', 'published',
      'Growth 1031', 'https://www.growth1031.com/webinars-and-workshops', false, true
    ),
    (
      'na1031-epc-san-diego-20260811', 'meeting', '1031 Exchange Professionals Lunch – San Diego',
      'In-person 1031 exchange professionals lunch. The organizer has not published a time on its event calendar.',
      '2026-08-11 16:00:00+00'::timestamptz, '2026-08-11 17:00:00+00'::timestamptz,
      'Location announced by organizer', 'San Diego', 'CA', '00000', 0::numeric, 1000,
      'Exchange Professionals Corporation', '', '', 'published',
      'EPC1031', 'https://www.epc1031.com/events/', true, true
    ),
    (
      'na1031-ipx-intro-20260812', 'meeting', 'Introduction to 1031 Exchanges',
      'Online introductory 1031 exchange webinar presented by IPX1031.',
      '2026-08-12 18:00:00+00'::timestamptz, '2026-08-12 19:00:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'IPX1031', '', '', 'published',
      'IPX1031', 'https://www.ipx1031.com/ipx1031-webinars/', false, true
    ),
    (
      'na1031-epc-tax-hub-20260819', 'meeting', '1031 Tax Hub Calculator Webinar',
      'Online 1031 Tax Hub calculator webinar. The organizer has not published a time on its event calendar.',
      '2026-08-19 16:00:00+00'::timestamptz, '2026-08-19 17:00:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'Exchange Professionals Corporation', '', '', 'published',
      'EPC1031', 'https://www.epc1031.com/events/', true, true
    ),
    (
      'na1031-ipx-advanced-20260819', 'meeting', 'Advanced Issues in 1031 Exchanges',
      'Online advanced 1031 exchange webinar presented by IPX1031.',
      '2026-08-19 18:00:00+00'::timestamptz, '2026-08-19 19:00:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'IPX1031', '', '', 'published',
      'IPX1031', 'https://www.ipx1031.com/ipx1031-webinars/', false, true
    ),
    (
      'na1031-epc-los-angeles-20260825', 'meeting', '1031 Exchange Professionals Lunch – Los Angeles',
      'In-person 1031 exchange professionals lunch. The organizer has not published a time on its event calendar.',
      '2026-08-25 16:00:00+00'::timestamptz, '2026-08-25 17:00:00+00'::timestamptz,
      'Location announced by organizer', 'Los Angeles', 'CA', '00000', 0::numeric, 1000,
      'Exchange Professionals Corporation', '', '', 'published',
      'EPC1031', 'https://www.epc1031.com/events/', true, true
    ),
    (
      'na1031-ipx-intro-20260909', 'meeting', 'Introduction to 1031 Exchanges',
      'Online introductory 1031 exchange webinar presented by IPX1031.',
      '2026-09-09 18:00:00+00'::timestamptz, '2026-09-09 19:00:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'IPX1031', '', '', 'published',
      'IPX1031', 'https://www.ipx1031.com/ipx1031-webinars/', false, true
    ),
    (
      'na1031-epc-san-diego-20260910', 'meeting', '1031 Exchange Professionals Lunch – San Diego',
      'In-person 1031 exchange professionals lunch. The organizer has not published a time on its event calendar.',
      '2026-09-10 16:00:00+00'::timestamptz, '2026-09-10 17:00:00+00'::timestamptz,
      'Location announced by organizer', 'San Diego', 'CA', '00000', 0::numeric, 1000,
      'Exchange Professionals Corporation', '', '', 'published',
      'EPC1031', 'https://www.epc1031.com/events/', true, true
    ),
    (
      'na1031-fea-conference-20260915', 'event', 'Federation of Exchange Accommodators Annual Conference',
      'Annual Federation of Exchange Accommodators conference, September 15–17. Confirm venue, schedule, pricing, and registration with the organizer.',
      '2026-09-15 16:00:00+00'::timestamptz, '2026-09-18 00:00:00+00'::timestamptz,
      'Venue announced by organizer', 'Salt Lake City', 'UT', '00000', 0::numeric, 1000,
      'Federation of Exchange Accommodators', '', '', 'published',
      'EPC1031 event calendar', 'https://www.epc1031.com/events/', true, true
    ),
    (
      'na1031-epc-tax-hub-20260916', 'meeting', '1031 Tax Hub Calculator Webinar',
      'Online 1031 Tax Hub calculator webinar. The organizer has not published a time on its event calendar.',
      '2026-09-16 16:00:00+00'::timestamptz, '2026-09-16 17:00:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'Exchange Professionals Corporation', '', '', 'published',
      'EPC1031', 'https://www.epc1031.com/events/', true, true
    ),
    (
      'na1031-epc-los-angeles-20260922', 'meeting', '1031 Exchange Professionals Lunch – Los Angeles',
      'In-person 1031 exchange professionals lunch. The organizer has not published a time on its event calendar.',
      '2026-09-22 16:00:00+00'::timestamptz, '2026-09-22 17:00:00+00'::timestamptz,
      'Location announced by organizer', 'Los Angeles', 'CA', '00000', 0::numeric, 1000,
      'Exchange Professionals Corporation', '', '', 'published',
      'EPC1031', 'https://www.epc1031.com/events/', true, true
    ),
    (
      'na1031-ipx-advanced-20260923', 'meeting', 'Advanced Issues in 1031 Exchanges',
      'Online advanced 1031 exchange webinar presented by IPX1031.',
      '2026-09-23 18:00:00+00'::timestamptz, '2026-09-23 19:00:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'IPX1031', '', '', 'published',
      'IPX1031', 'https://www.ipx1031.com/ipx1031-webinars/', false, true
    ),
    (
      'na1031-epc-tax-hub-20261021', 'meeting', '1031 Tax Hub Calculator Webinar',
      'Online 1031 Tax Hub calculator webinar. The organizer has not published a time on its event calendar.',
      '2026-10-21 16:00:00+00'::timestamptz, '2026-10-21 17:00:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'Exchange Professionals Corporation', '', '', 'published',
      'EPC1031', 'https://www.epc1031.com/events/', true, true
    ),
    (
      'na1031-epc-los-angeles-20261022', 'meeting', '1031 Exchange Professionals Lunch – Los Angeles',
      'In-person 1031 exchange professionals lunch. The organizer has not published a time on its event calendar.',
      '2026-10-22 16:00:00+00'::timestamptz, '2026-10-22 17:00:00+00'::timestamptz,
      'Location announced by organizer', 'Los Angeles', 'CA', '00000', 0::numeric, 1000,
      'Exchange Professionals Corporation', '', '', 'published',
      'EPC1031', 'https://www.epc1031.com/events/', true, true
    ),
    (
      'na1031-jeremiah-long-20261028', 'event', '30th Annual Jeremiah Long Memorial National Conference',
      'National 1031 exchange conference, October 28–30. Confirm the agenda, pricing, and registration with 1031 Services.',
      '2026-10-28 16:00:00+00'::timestamptz, '2026-10-31 00:00:00+00'::timestamptz,
      'Westin Kierland Resort', 'Scottsdale', 'AZ', '85254', 0::numeric, 1000,
      '1031 Services, Inc.', '', '', 'published',
      '1031 Services', 'https://www.1031services.com/events', true, true
    ),
    (
      'na1031-epc-tax-hub-20261118', 'meeting', '1031 Tax Hub Calculator Webinar',
      'Online 1031 Tax Hub calculator webinar. The organizer has not published a time on its event calendar.',
      '2026-11-18 17:00:00+00'::timestamptz, '2026-11-18 18:00:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'Exchange Professionals Corporation', '', '', 'published',
      'EPC1031', 'https://www.epc1031.com/events/', true, true
    ),
    (
      'na1031-epc-tax-hub-20261216', 'meeting', '1031 Tax Hub Calculator Webinar',
      'Online 1031 Tax Hub calculator webinar. The organizer has not published a time on its event calendar.',
      '2026-12-16 17:00:00+00'::timestamptz, '2026-12-16 18:00:00+00'::timestamptz,
      'Online', 'Virtual', 'NA', '00000', 0::numeric, 1000,
      'Exchange Professionals Corporation', '', '', 'published',
      'EPC1031', 'https://www.epc1031.com/events/', true, true
    )
)
insert into public.events (
  source_event_key, kind, title, description, starts_at, ends_at,
  address_line_1, city, state, postal_code, cost, capacity,
  contact_name, contact_phone, contact_email, status, created_by,
  source_name, source_url, time_tba, is_external
)
select
  listed.source_event_key,
  listed.kind::public.event_kind,
  listed.title,
  listed.description,
  listed.starts_at,
  listed.ends_at,
  listed.address_line_1,
  listed.city,
  listed.state,
  listed.postal_code,
  listed.cost,
  listed.capacity,
  listed.contact_name,
  listed.contact_phone,
  listed.contact_email,
  listed.status::public.event_status,
  admin_user.user_id,
  listed.source_name,
  listed.source_url,
  listed.time_tba,
  listed.is_external
from listed_events listed
cross join admin_user
on conflict (source_event_key) do update set
  kind = excluded.kind,
  title = excluded.title,
  description = excluded.description,
  starts_at = excluded.starts_at,
  ends_at = excluded.ends_at,
  address_line_1 = excluded.address_line_1,
  city = excluded.city,
  state = excluded.state,
  postal_code = excluded.postal_code,
  contact_name = excluded.contact_name,
  status = excluded.status,
  source_name = excluded.source_name,
  source_url = excluded.source_url,
  time_tba = excluded.time_tba,
  is_external = excluded.is_external,
  updated_at = now();

insert into public.zander_boards (event_id, created_by)
select event.id, event.created_by
from public.events event
where event.is_external = true
  and event.source_event_key like 'na1031-%'
  and not exists (
    select 1 from public.zander_boards board where board.event_id = event.id
  );
