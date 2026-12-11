# Lab 5 AI collaboration record

## Summary

I used ChatGPT to plan Lab 5 from the assignment brief, including the
five-table schema, migration, fictional seed data, RLS, server routes, UI
states, and security checks. No Gemini prompts or responses were used.

## AI suggestions

- Suggested a five-table schema with `property_sponsors` for the
  many-to-many relationship and the existing JSON Schema for listing
  validation.
- Recommended default-deny RLS, least-privilege column grants, and
  server-only use of the Supabase service-role key.

I approved the schema and recommended design; no suggestions were rejected.

## Student review

I reviewed and approved the schema and deletion behavior before the migration
draft was created. I also approved local-only validation and did not authorize
applying the migration or making a commit.

Available static checks passed: lint, TypeScript, and 11 unit tests. The
migration, seed, RLS tests, and database integration tests were not run
because Docker was unavailable.

No database or RLS behavior has been personally verified. No hosted database
change was made. The implementation was committed as `5005380` and pushed to
the `feature/database` branch.
