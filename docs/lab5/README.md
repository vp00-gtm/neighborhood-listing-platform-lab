# CIS 3610 Lab 5

## What is implemented

- `supabase/migrations/20261207185300_create_lab5_listing_schema.sql` defines
  the five tables, constraints, foreign keys, grants, and RLS policies.
- `docs/lab5/erd.md` documents the relationships and deletion behavior.
- `scripts/seed-local-supabase.ts` seeds fictional local Auth users, profiles,
  sponsors, properties, property-sponsor links, and inquiries.
- `docs/lab5/rls-test-matrix.md` lists the expected permissions by actor.
- `GET /api/properties` reads approved listings and the UI fetches them with
  loading, empty, retry, and error states.
- `PATCH /api/properties/[propertyId]` accepts validated edits only for the
  authenticated owner of an unapproved listing.

The route handlers use the signed-in user's session and depend on RLS. They do
not use the service-role key. The local seed script does use that key, refuses
non-loopback URLs, and does not print it.

## Environment configuration

Next.js reads environment files from the repository root. `.env.local` is
ignored by Git; `.env.example` contains placeholders only. `NEXT_PUBLIC_`
variables are exposed to browser bundles, so only the Supabase URL and
publishable key use that prefix. `SUPABASE_SERVICE_ROLE_KEY` must remain
server-only and is used only by the local seed script.

Do not paste real keys or passwords into source files, commits, chat, or this
documentation.

## Local database setup

Database work has **not** been run because the Docker engine was unavailable.
When Docker Desktop is running:

1. From the repository root, initialize the Supabase local project if needed:
   `npx supabase init`.
2. Start the local Supabase services: `npx supabase start`.
3. Review the local URL and keys shown by `npx supabase status`. Copy them
   privately into the ignored `.env.local`; never paste the output into chat.
4. Apply migrations to the local database with `npx supabase db reset`.
   **This resets local database contents. Do not point it at a hosted or
   production project.**
5. Run the fictional seed: `npm run seed:local`.
6. Follow the cases in `docs/lab5/rls-test-matrix.md` and record observed
   results there.

No hosted or production database has been modified.

## API behavior

### `GET /api/properties`

Returns an object with a `properties` array. The SQL query selects only the
listing fields needed by the interface; RLS restricts results to approved
properties. Sponsor associations are loaded separately and filtered by RLS to
active sponsors. Database details are logged by error code only, and the
client receives a generic error response.

### `PATCH /api/properties/[propertyId]`

Requires a verified Supabase user session. The route allows only editable
listing fields, merges a partial update with the current listing, and validates
the complete resulting record with the existing AJV/JSON Schema validator.
Owner and approval fields are rejected. The database policy and column grants
provide a second authorization boundary.

No administrator API endpoint is implemented in this lab. Do not treat
user-editable profile metadata as an administrator role; any later admin route
must verify a trusted server-side identity before using service-role access.

## Verification status

Static project checks completed so far:

- `npm run lint`: passed.
- `npm exec tsc -- --noEmit`: passed.
- `npm test`: 11 tests passed.
- `git diff --check`: passed.

The production build compiled the application but stopped at Next.js's
security guard because the installed Next.js version is flagged as vulnerable.
See the final handoff for the advisories and the requested upgrade decision.

`npm audit --omit=dev` reports a moderate Next.js vulnerability. The full audit
reports 1 critical `cross-spawn` issue and 8 moderate issues, including
`minimatch` and Next.js. No dependency fixes have been applied pending review.

Migration execution, seed execution, RLS tests, and route/database integration
tests remain incomplete. A targeted token-pattern scan of current source and
Git history returned no matches, and no `.env*` file is tracked; this is not a
substitute for a dedicated secret scanner. No database or RLS test is claimed
as passed.

## Git

Work is on `feature/database`. Nothing has been committed or pushed.
