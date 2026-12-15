-- Add Hotel, Resort, and Residential Duplex to the PDF import allowlist. Apply after 0031.
begin;

create or replace function public.admin_import_pdf_property(
  p_import_id uuid,
  p_property jsonb,
  p_owner_id uuid default null,
  p_new_member jsonb default null,
  p_event_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := p_owner_id;
  v_member jsonb;
  v_property public.properties%rowtype;
  v_title text := btrim(p_property->>'title');
  v_subtype text := btrim(p_property->>'subtype');
  v_address text := btrim(p_property->>'address');
  v_city text := btrim(p_property->>'city');
  v_state text := upper(btrim(p_property->>'state'));
  v_postal text := coalesce(btrim(p_property->>'postalCode'), '');
  v_website text := nullif(btrim(p_property->>'websiteUrl'), '');
  v_value numeric;
  v_debt numeric;
  v_description text := nullif(btrim(p_property->>'description'), '');
begin
  if not public.is_admin() or not exists (
    select 1 from public.profiles where id = auth.uid() and is_active
  ) then
    raise exception 'An active administrator account is required.' using errcode = '42501';
  end if;

  if p_import_id is null or jsonb_typeof(p_property) is distinct from 'object' then
    raise exception 'Review the property details before importing.' using errcode = '22023';
  end if;

  -- If a request committed but its response was lost, return the same property.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_import_id::text, 2525));
  select * into v_property from public.properties where pdf_import_id = p_import_id;
  if not found then
    if coalesce(length(v_title), 0) not between 1 and 200
       or coalesce(length(v_address), 0) not between 1 and 300
       or coalesce(length(v_city), 0) not between 1 and 100
       or v_state is null or v_state !~ '^[A-Z]{2}$'
       or length(v_postal) > 12
       or v_subtype is null or v_subtype not in (
         'Commercial', 'Apartments', 'Multifamily 2–4 units', 'Residential',
         'Residential · SFH', 'Residential · Townhome', 'Residential · Condo',
         'Land · Residential', 'Land · Commercial', 'Land · Unrestricted', 'Mobile Home', 'Mobile Home Park',
         'Hotel', 'Resort', 'Residential Duplex'
       )
       or (v_website is not null and (length(v_website) > 2048 or v_website !~* '^https?://[^[:space:]]+$')) then
      raise exception 'Review the title, property type, address, or website.' using errcode = '22023';
    end if;
    v_value := nullif(p_property->>'value', '')::numeric;
    v_debt := nullif(p_property->>'debt', '')::numeric;
    if v_value is null or not (v_value between 0 and 999999999999.99)
       or (v_debt is not null and not (v_debt between 0 and 999999999999.99)) then
      raise exception 'Enter a valid market value and debt amount.' using errcode = '22023';
    end if;

    if (v_owner_id is null) = (p_new_member is null) then
      raise exception 'Select one existing member or provide a new member’s details.' using errcode = '22023';
    end if;
    if p_new_member is not null then
      v_member := public.admin_create_user(
        p_new_member->>'fullName', p_new_member->>'email', p_new_member->>'password',
        'member', p_new_member->>'mobilePhone'
      );
      v_owner_id := (v_member->>'id')::uuid;
    end if;
    if not exists (select 1 from public.profiles where id = v_owner_id and is_active) then
      raise exception 'Select an active council member.' using errcode = '22023';
    end if;

    if v_debt is null then
      v_description := concat_ws(E'\n\n', left(v_description, 11500),
        'Debt was not confirmed during PDF import. The debt field uses $0 as a placeholder; calculated equity is unverified.');
    end if;

    insert into public.properties (
      pdf_import_id, owner_id, title, category, subtype, address_line_1, city, state, postal_code,
      market_value, debt, noi, acreage, square_feet, zoning, website_url, description,
      control_type, motivation, status
    ) values (
      p_import_id, v_owner_id, v_title,
      case when v_subtype like 'Land%' then 'Land'
           when v_subtype like 'Residential%' or v_subtype in ('Apartments', 'Mobile Home') or v_subtype like 'Multifamily%' then 'Residential'
           else 'Commercial' end,
      v_subtype, v_address, v_city, v_state, v_postal,
      v_value, coalesce(v_debt, 0), nullif(p_property->>'noi', '')::numeric,
      nullif(p_property->>'acreage', '')::numeric, nullif(p_property->>'squareFeet', '')::numeric,
      nullif(btrim(p_property->>'zoning'), ''), v_website, left(v_description, 12000),
      nullif(p_property->>'controlType', ''), nullif(p_property->>'motivation', '')::smallint, 'draft'
    )
    returning * into v_property;

    if nullif(btrim(p_property->>'listingName'), '') is not null
       or nullif(btrim(p_property->>'listingEmail'), '') is not null
       or nullif(btrim(p_property->>'listingPhone'), '') is not null then
      perform public.save_property_listing_contact(v_property.id,
        p_property->>'listingName', p_property->>'listingEmail', p_property->>'listingPhone');
    end if;


    if p_event_id is not null then
      perform public.register_property_for_event(v_property.id, p_event_id);
    end if;
  end if;

  return (to_jsonb(v_property) - 'pdf_import_id') || jsonb_build_object('owner',
    (select jsonb_build_object('full_name', full_name) from public.profiles where id = v_property.owner_id)
  );
end;
$$;

notify pgrst, 'reload schema';
commit;
