begin;

create table public.properties (
  property_id text primary key
    check (property_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (btrim(title) <> ''),
  street text not null check (btrim(street) <> ''),
  city text not null check (btrim(city) <> ''),
  state text not null check (state ~ '^[A-Z]{2}$'),
  zip_code text not null check (zip_code ~ '^[0-9]{5}$'),
  price numeric(10, 2) not null check (price >= 0),
  bedrooms integer not null check (bedrooms >= 0),
  bathrooms numeric(4, 1) not null check (bathrooms >= 0),
  square_feet integer not null check (square_feet > 0),
  amenities text[] not null default '{}'
    check (
      amenities <@ array[
        'air-conditioning',
        'balcony',
        'bike-storage',
        'dishwasher',
        'in-unit-laundry',
        'off-street-parking',
        'pet-friendly',
        'shared-garden'
      ]::text[]
    ),
  image_path text not null
    check (image_path ~ '^/images/[a-z0-9-]+[.]svg$'),
  image_alt text not null check (btrim(image_alt) <> ''),
  source_note text not null check (btrim(source_note) <> ''),
  owner_id uuid references auth.users (id) on delete set null,
  is_approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sponsors (
  sponsor_id text primary key
    check (sponsor_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  business_name text not null check (btrim(business_name) <> ''),
  website_url text not null
    check (website_url ~ '^https://[^[:space:]]+$'),
  business_category text not null
    check (
      business_category in (
        'community-services',
        'food-and-drink',
        'home-services'
      )
    ),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.property_sponsors (
  property_id text not null
    references public.properties (property_id) on delete cascade,
  sponsor_id text not null
    references public.sponsors (sponsor_id) on delete cascade,
  primary key (property_id, sponsor_id)
);

create table public.profiles (
  id uuid primary key
    references auth.users (id) on delete cascade,
  display_name text
    check (display_name is null or btrim(display_name) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inquiries (
  inquiry_id uuid primary key default gen_random_uuid(),
  property_id text not null
    references public.properties (property_id) on delete restrict,
  profile_id uuid not null
    references public.profiles (id) on delete cascade,
  message text not null
    check (btrim(message) <> '' and char_length(message) <= 4000),
  created_at timestamptz not null default now()
);

create index properties_owner_id_idx
  on public.properties (owner_id)
  where owner_id is not null;
create index properties_approved_city_idx
  on public.properties (city)
  where is_approved;
create index property_sponsors_sponsor_id_idx
  on public.property_sponsors (sponsor_id);
create index inquiries_profile_id_created_at_idx
  on public.inquiries (profile_id, created_at desc);
create index inquiries_property_id_idx
  on public.inquiries (property_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create trigger properties_set_updated_at
  before update on public.properties
  for each row execute function public.set_updated_at();
create trigger sponsors_set_updated_at
  before update on public.sponsors
  for each row execute function public.set_updated_at();
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.properties enable row level security;
alter table public.properties force row level security;
alter table public.sponsors enable row level security;
alter table public.sponsors force row level security;
alter table public.property_sponsors enable row level security;
alter table public.property_sponsors force row level security;
alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.inquiries enable row level security;
alter table public.inquiries force row level security;

create policy properties_public_read_approved
  on public.properties for select to anon, authenticated
  using (is_approved);

create policy properties_owner_read_draft
  on public.properties for select to authenticated
  using (owner_id = (select auth.uid()) and not is_approved);

create policy properties_owner_insert_draft
  on public.properties for insert to authenticated
  with check (owner_id = (select auth.uid()) and not is_approved);

create policy properties_owner_update_draft
  on public.properties for update to authenticated
  using (owner_id = (select auth.uid()) and not is_approved)
  with check (owner_id = (select auth.uid()) and not is_approved);

create policy sponsors_public_read_active
  on public.sponsors for select to anon, authenticated
  using (is_active);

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
    )
  );

create policy property_sponsors_owner_read_draft
  on public.property_sponsors for select to authenticated
  using (
    exists (
      select 1
      from public.properties as property
      where property.property_id = property_sponsors.property_id
        and property.owner_id = (select auth.uid())
        and not property.is_approved
    )
  );

create policy property_sponsors_owner_insert_draft
  on public.property_sponsors for insert to authenticated
  with check (
    exists (
      select 1
      from public.properties as property
      where property.property_id = property_sponsors.property_id
        and property.owner_id = (select auth.uid())
        and not property.is_approved
    )
    and exists (
      select 1
      from public.sponsors as sponsor
      where sponsor.sponsor_id = property_sponsors.sponsor_id
        and sponsor.is_active
    )
  );

create policy property_sponsors_owner_delete_draft
  on public.property_sponsors for delete to authenticated
  using (
    exists (
      select 1
      from public.properties as property
      where property.property_id = property_sponsors.property_id
        and property.owner_id = (select auth.uid())
        and not property.is_approved
    )
  );

create policy profiles_read_self
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_insert_self
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));

create policy profiles_update_self
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy inquiries_read_self
  on public.inquiries for select to authenticated
  using (profile_id = (select auth.uid()));

create policy inquiries_insert_self_for_approved_property
  on public.inquiries for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and exists (
      select 1
      from public.properties as property
      where property.property_id = inquiries.property_id
        and property.is_approved
    )
  );

revoke all on public.properties, public.sponsors, public.property_sponsors,
  public.profiles, public.inquiries from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on public.properties, public.sponsors, public.property_sponsors,
  public.profiles, public.inquiries to service_role;

grant select (
  property_id, title, street, city, state, zip_code, price, bedrooms,
  bathrooms, square_feet, amenities, image_path, image_alt, source_note
) on public.properties to anon, authenticated;
grant select (is_approved) on public.properties to anon;
grant select (owner_id, is_approved) on public.properties to authenticated;
grant insert (
  property_id, title, street, city, state, zip_code, price, bedrooms,
  bathrooms, square_feet, amenities, image_path, image_alt, source_note,
  owner_id
) on public.properties to authenticated;
grant update (
  title, street, city, state, zip_code, price, bedrooms, bathrooms,
  square_feet, amenities, image_path, image_alt, source_note
) on public.properties to authenticated;

grant select (
  sponsor_id, business_name, website_url, business_category, is_active
)
  on public.sponsors to anon, authenticated;
grant select, insert, delete on public.property_sponsors
  to authenticated;
grant select (property_id, sponsor_id) on public.property_sponsors to anon;
grant select (id, display_name, created_at, updated_at)
  on public.profiles to authenticated;
grant insert (id, display_name) on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select (inquiry_id, property_id, profile_id, message, created_at)
  on public.inquiries to authenticated;
grant insert (property_id, profile_id, message)
  on public.inquiries to authenticated;

commit;
