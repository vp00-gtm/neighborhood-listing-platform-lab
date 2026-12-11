# Lab 5 RLS test matrix

## Status

**Database tests have not been executed.** The Docker engine was unavailable
during this work, so neither the migration nor seed was applied. Do not mark
any expected result below as passed until it is checked against a local
development database.

## Local test setup

1. Start Docker Desktop.
2. Start a local Supabase stack and apply migrations with `supabase start` and
   `supabase db reset`.
3. Configure the loopback Supabase URL and its server-only service-role key in
   the ignored `.env.local`; never paste the key into source control or chat.
4. Run `npm run seed:local`.
5. Use the local SQL editor or `supabase db` commands to run the cases below.

The seed creates two fictional Auth users with `.invalid` email addresses, two
profiles, five approved synthetic properties, one unapproved owner draft, and
two fictional inquiries. Re-running it inserts only missing records so that
existing local edits are not overwritten.

## Expected results

| Actor | Operation | Expected result |
| --- | --- | --- |
| Anonymous | Select approved properties and their active sponsors | Allowed; only public listing fields are selectable. |
| Anonymous | Select an unapproved property or inactive sponsor | No rows visible. |
| Anonymous | Select profiles or inquiries | Denied by missing table privileges; no private rows are returned. |
| Anonymous | Insert or update a property, profile, or inquiry | Denied. |
| Demo owner | Select the owner's unapproved draft | Allowed. |
| Demo owner | Insert a draft with `owner_id` equal to their own user ID | Allowed; approval defaults to false. |
| Demo owner | Insert a draft owned by another user or with approval enabled | Denied by the insert policy; owners cannot set the approval column. |
| Demo owner | Update allowed fields on the owner's unapproved draft | Allowed. |
| Demo owner | Update another user's draft | No row is visible/updated. |
| Demo owner | Update an approved listing or set `is_approved` | Denied; update policy blocks approved rows and column grants block changing approval. |
| Demo owner | Change `owner_id` to another user | Denied; owner column is not granted for updates. |
| Other authenticated user | Select/update the demo owner's draft | No row is visible/updated. |
| Other authenticated user | Read the demo renter's inquiries | No rows visible. |
| Other authenticated user | Insert an inquiry with another profile's ID | Denied by the inquiry insert policy. |
| Authenticated user | Claim an administrator role in user-editable metadata and attempt an admin action | No admin action is exposed to clients; user-provided role metadata grants no database access. |
| Demo renter | Read own profile and inquiries | Allowed. |
| Demo renter | Insert an inquiry for an approved property using own profile ID | Allowed. |
| Demo renter | Insert an inquiry for a draft or nonexistent property | Denied. |
| Trusted `service_role` | Read or seed local test records | Allowed because this role bypasses RLS; keep it server-only and use only for trusted local setup/admin work. |

PostgreSQL may represent an RLS-filtered `SELECT` as an empty result and an
unauthorized `UPDATE` as zero affected rows rather than a SQL error. Verify
the returned row counts as well as error responses. Do not treat a zero-row
update as a successful data change.

## Actual results

Not run; local PostgreSQL/Supabase was unavailable. Record observed results
here after running each case. No security test is claimed as passed.
