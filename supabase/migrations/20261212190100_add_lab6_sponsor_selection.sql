begin;

alter table public.properties
  add column latitude numeric(9, 6),
  add column longitude numeric(9, 6),
  add constraint properties_coordinates_pair_check
    check ((latitude is null) = (longitude is null)),
  add constraint properties_latitude_check
    check (latitude is null or latitude between -90 and 90),
  add constraint properties_longitude_check
    check (longitude is null or longitude between -180 and 180);

alter table public.sponsors
  add column is_approved boolean not null default false,
  add column placements text[] not null default '{}',
  add column campaign_start_at timestamptz,
  add column campaign_end_at timestamptz,
  add column approved_zip_codes text[] not null default '{}',
  add column approved_latitude numeric(9, 6),
  add column approved_longitude numeric(9, 6),
  add column geographic_radius_miles numeric(8, 2) not null default 0,
  add column priority integer not null default 0;

alter table public.sponsors
  add constraint sponsors_campaign_dates_check
    check (
      (campaign_start_at is null and campaign_end_at is null)
      or (
        campaign_start_at is not null
        and campaign_end_at is not null
        and campaign_end_at >= campaign_start_at
      )
    ),
  add constraint sponsors_placements_check
    check (placements <@ array['home-banner', 'property-card']::text[]),
  add constraint sponsors_radius_check
    check (geographic_radius_miles >= 0);

grant select (latitude, longitude)
  on public.properties to anon, authenticated;

-- The existing records are fictional seed sponsors and are only enabled by
-- their seed scripts. Keep a conservative default for any manually imported row.
drop policy sponsors_public_read_active on public.sponsors;
create policy sponsors_public_read_active
  on public.sponsors for select to anon, authenticated
  using (is_active and is_approved);

drop policy property_sponsors_public_read_visible
  on public.property_sponsors;
create policy property_sponsors_public_read_visible
  on public.property_sponsors for select to anon, authenticated
  using (
    exists (
      select 1
      from public.properties as property
      join public.sponsors as sponsor
        on sponsor.sponsor_id = property_sponsors.sponsor_id
      where property.property_id = property_sponsors.property_id
        and property.is_approved
        and sponsor.is_active
        and sponsor.is_approved
    )
  );

revoke all on public.sponsors from public, anon, authenticated;
grant select (
  sponsor_id,
  business_name,
  website_url,
  business_category,
  is_active,
  is_approved,
  placements,
  campaign_start_at,
  campaign_end_at,
  approved_zip_codes,
  approved_latitude,
  approved_longitude,
  geographic_radius_miles,
  priority
) on public.sponsors to anon, authenticated;
grant all on public.sponsors to service_role;

commit;
