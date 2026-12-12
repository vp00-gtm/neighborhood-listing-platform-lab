# Lab 6: Deterministic Sponsor Selector

## Eligibility policy

A sponsor is eligible only when all of these are true:

- `is_approved` is true.
- `is_active` is true.
- The requested placement is included in `placements`.
- The injected/observed date is from `campaign_start_at` through
  `campaign_end_at`, inclusive.
- The requested ZIP is in `approved_zip_codes`, or valid coordinates are
  within `geographic_radius_miles` of an approved coordinate.
- When available, each property supplies both latitude and longitude to the
  selector. Missing coordinate pairs leave exact-ZIP matching available but
  cannot qualify a radius-only sponsor.

Invalid ZIP codes, invalid coordinates, empty candidate lists, missing
campaign dates, and invalid campaign ranges produce no match. No personal
profile, browsing history, caller identity, or protected-class information is
used.

## Matching module

The pure function is
[`selectSponsor`](/src/lib/sponsor-selection.ts). It accepts a placement and
geographic context, candidate sponsors, and an optional `now` date. Passing the
clock makes tests independent of wall-clock time.

The tie-breaker is priority descending, then distance ascending when coordinates
exist, then `sponsor_id` ascending. Priority is explicit and objective. Sponsor
ID provides a final stable result even when no other criterion separates equal
candidates. This deterministic order avoids random selection.

## UI and fallback

The Property Explorer uses the selector rather than taking the first sponsor.
Sponsor banners and property cards pass property coordinates when available.
Both placements show a visible `Sponsored` disclosure and route clicks through
`/api/sponsor-click/[sponsorId]`. The home banner shows "Discover more local
resources in your neighborhood." when no sponsor qualifies; a property card
omits its sponsor section in that case.

## Redirect safety

The redirect route reads the approved database record and never trusts a
destination supplied by the browser. It also checks the approved property,
the property-sponsor association, and the same placement and geographic
eligibility rules used to render the sponsor. It rejects:

- Missing or unapproved sponsors.
- Inactive or non-current campaigns.
- Unsupported placements.
- Unsafe schemes such as `javascript:` and `http:`.
- Credentials, local/test-only hostnames, IPv6 literals, and private or
  reserved IPv4 destinations.

## Impressions and privacy

A client sends an impression request only after a sponsor placement is
displayed. The server verifies the sponsor is eligible and linked to the
approved property. The server generates the event timestamp and coarse context;
client-supplied timestamps and extra fields are rejected. The event is logged
but not persisted. It contains only:

- Sponsor ID.
- Placement.
- Timestamp.
- Coarse page context.

No IP addresses or caller identifiers are stored or added to the payload.

## Database verification

### Status: inspected, not executed

The base migration creates the properties, sponsors, property-sponsors,
profiles, and inquiries tables. The Lab 6 migration adds paired, range-checked
property latitude/longitude columns and sponsor approval, placement, campaign,
geographic, and priority fields. It changes public sponsor RLS to require both
active and approved status, explicitly checks approval in the public
property-sponsor policy, and grants only the selection fields needed by the app.
These files were reviewed, but **their SQL was not applied or validated against
a running PostgreSQL database**.

The environment check found:

- Docker CLI 29.9.2 is installed, but it cannot connect to the Docker Desktop
  Linux engine named pipe. Docker Desktop is not installed at its standard
  executable path or running.
- Supabase CLI is not installed.
- `supabase/config.toml` is missing.
- `.env.local` and local database credentials are missing.
- Migration and seed commands were not run; there are no database results to
  report.

After installing and starting Docker Desktop and making the Supabase CLI
available, use these commands from the repository root:

```powershell
winget install --id Docker.DockerDesktop --exact
npm install --save-dev supabase
npx supabase --version
npx supabase init
npx supabase start
npx supabase status
```

Restart Windows if the Docker Desktop installer requests it, then launch
Docker Desktop and wait for its engine to report ready before running the
Supabase commands. Installing the CLI as a development dependency changes the
package manifest and lockfile; include those changes only if you intend to
keep the CLI as a project tool.

`supabase init` is needed because this checkout has no local Supabase config.
Use the local URL and keys shown by `supabase status` to create `.env.local`;
do not commit that file or paste service-role keys into documentation. The seed
script requires `NEXT_PUBLIC_SUPABASE_URL` to be a loopback HTTP URL and
`SUPABASE_SERVICE_ROLE_KEY` to be server-only.

If this is a fresh local database with no data to preserve, apply the migrations
using:

```powershell
npx supabase db reset
npm run seed:local
```

**Warning:** `supabase db reset` recreates the local database and deletes its
current local data. Do not run it if that data needs to be kept. Afterward,
inspect the result in Supabase Studio or run:

```sql
select sponsor_id, is_approved, is_active, placements,
       campaign_start_at, campaign_end_at, approved_zip_codes,
       approved_latitude, approved_longitude, geographic_radius_miles, priority
from public.sponsors
order by sponsor_id;
```

Migration structure can be checked with:

```sql
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in ('properties', 'sponsors')
order by ordinal_position;

select conname, pg_get_constraintdef(oid)
from pg_constraint
where conrelid in (
  'public.properties'::regclass,
  'public.sponsors'::regclass
)
order by conname;

select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('properties', 'sponsors', 'property_sponsors')
order by tablename, indexname;
```

The sponsor-related RLS policies can be inspected with:

```sql
select policyname, tablename, qual
from pg_policies
where schemaname = 'public'
  and tablename in ('sponsors', 'property_sponsors')
order by tablename, policyname;
```

To check public visibility after seeding, run these as the `anon` database
role. The unapproved and inactive demo sponsor IDs should return no rows:

```sql
set role anon;
select sponsor_id, is_approved, is_active
from public.sponsors
where sponsor_id in ('lab6-unapproved-demo', 'lab6-inactive-demo');
reset role;
```

Record the actual catalog query output after database access is available;
none has been produced yet.

## EXPLAIN query performance

### Status: not run

The click-access check in `src/lib/sponsor-access.ts` issues three lookups:
approved property by ID, sponsor links by property ID, and candidate sponsors
by their linked IDs. The listing endpoint also loads approved properties and
their sponsor links. Run these statements in the local Supabase SQL editor
after migrations and seed to inspect the click-access query plans:

```sql
explain (analyze, buffers)
select property_id, zip_code, latitude, longitude
from public.properties
where property_id = 'maple-court-apartment'
  and is_approved = true;

explain (analyze, buffers)
select property_id, sponsor_id
from public.property_sponsors
where property_id = 'maple-court-apartment'
order by sponsor_id;

explain (analyze, buffers)
select sponsor_id, website_url, is_approved, is_active, placements,
       campaign_start_at, campaign_end_at, approved_zip_codes,
       approved_latitude, approved_longitude, geographic_radius_miles, priority
from public.sponsors
where sponsor_id in (
  'clover-key-home-repair',
  'moonbeam-garden-coop',
  'lab6-unapproved-demo',
  'lab6-inactive-demo',
  'lab6-expired-demo',
  'lab6-future-demo',
  'lab6-radius-only-demo',
  'lab6-outside-radius-demo'
);
```

No query plan or runtime was produced in this environment. By schema
inspection, the sponsor-ID lookup can use the sponsors primary-key index, and
the property-sponsor lookup filters on the leading column of its composite
primary key. The approved-properties query may scan the small table; the
existing approved-city index does not match that filter/order. Do not add an
index unless actual plans and representative data show a meaningful benefit.

## Seed verification

### Status: seed scenarios expanded and selector-tested; database seed not executed

[`seed-local-supabase.ts`](../../scripts/seed-local-supabase.ts) consumes the
fictional `data/seed/properties.json` records, uses `.invalid` demo account
emails, and refuses non-loopback HTTP URLs. It creates no real personal data.
Sponsor rows set selection fields and are upserted by sponsor ID. Existing
property/sponsor relationships are preserved; six additional fictional sponsor
rows are linked to `maple-court-apartment` using the existing relationship
table. Their IDs are unique and seed execution checks for collisions with the
base sponsors.

The seed now includes:

- Existing approved, active sponsors with exact ZIP coverage.
- High-priority unapproved and inactive records, to verify those disqualifying
  rules take precedence over priority.
- Approved and active records with expired and future campaign windows.
- A radius-only record with no approved ZIP codes and a two-mile coordinate
  radius.
- An approved and active record whose center is outside that same radius.
- Both supported placements on all seeded sponsor records.

Campaign windows are generated relative to the UTC day the seed script is run:
active records span that day, expired examples ended 60 days earlier, and
future examples begin 30 days later. These dates avoid becoming stale if the
seed is run later.

Focused selector tests use these same scenario rows and confirm the exact-ZIP
winner, the radius-only winner for a coordinate-bearing synthetic context, and
the outside-radius rejection. These are code-level tests; the seed has **not**
been executed against PostgreSQL.

The schema and listing response now support an optional latitude/longitude
pair. The Lab 6 migration adds nullable, range-checked property columns; the
synthetic seed supplies coordinates for all five demo listings. The selector,
banner, property card, click redirect, and impression verification pass those
coordinates when available. Legacy or newly created rows without coordinates
continue to support exact-ZIP matches, but cannot qualify radius-only sponsors.

The coordinate-based flow is covered by selector tests using the Maple Court
seed coordinates and the linked radius-only sponsor. It has not been tested
against database rows because the migration and seed remain unexecuted.

## Test commands

```powershell
npm test
npm run lint
npm run build
```

Actual verification:

- `npm test`: passed 27 tests, 0 failures after adding coordinate validation
  and seed-context checks.
- `npm run lint`: passed with no ESLint findings.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed on Next.js 16.5.1.
- Next.js is now 16.5.1 in the Lab 6 checkout; lint, tests, and build all pass
  after the upgrade.
- An HTTP check of `http://localhost:3000` returned 200. The browser loaded
  the home page, but `/api/properties` returned 503 and displayed the retry
  state because Supabase configuration is missing.
- Docker CLI is present but its daemon is unavailable. The Supabase CLI,
  `supabase/config.toml`, and `.env.local` are also absent. The local
  migration, seed, public-role RLS check, and EXPLAIN queries were not run.
- Earlier browser checks used intercepted synthetic property API data. The
  property-card disclosure has since changed from `Local Partner` to
  `Sponsored`; the updated label and coordinate-based UI flow have not been
  rechecked in a browser.
- These are UI checks with synthetic mocked responses, not database-backed
  checks. The updated impression endpoint requires a configured database and
  was not verified end-to-end.
- These browser checks did **not** use database data. Screenshots were captured
  in the browser session, but not saved as files under `docs/evidence/lab6/`.
- The live `/api/properties` request still returns 503 without Supabase config.
  Database-backed sponsor/fallback screenshots remain outstanding.

## Demonstration scenarios

### 1. Exact ZIP match

- Context: placement `home-banner`, ZIP `00001`, synthetic time
  `2026-12-12T12:00:00Z`.
- Candidates: Sponsor A with ZIP `00001`, approved/active, priority 30;
  Sponsor B with ZIP `00002`, approved/active, priority 20.
- Eligibility: A is exact-match eligible; B is geographically ineligible.
- Result: A.

### 2. Nearby radius match

- Context: ZIP `00002`, coordinates `(40.0, -73.0)`.
- Candidate: Sponsor C is approved/active and located at `(40.01, -73.01)` with
  a 2-mile radius.
- Eligibility: C has no exact ZIP match but is approximately 0.8 miles away.
- Result: C.

### 3. No eligible sponsor

- Candidates: one inactive sponsor, one expired sponsor, one unapproved
  sponsor, and one sponsor in ZIP `99999`.
- Context: placement `home-banner`, ZIP `00001`.
- Eligibility: all fail approval, status, campaign, or geographic rules.
- Result: no sponsor; show "Discover more local resources in your
  neighborhood."

## Submission evidence to collect

- Desktop screenshot of an eligible Sponsored banner.
- Mobile screenshot showing the disclosure and responsive layout.
- Screenshot of the fallback banner.
- Test terminal output.
- Lint and build terminal output.
- Local Supabase EXPLAIN output, if database access is available.
