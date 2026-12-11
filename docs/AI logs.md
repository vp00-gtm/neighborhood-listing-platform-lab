# CIS 3610 Lab 5 AI log

I used ChatGPT to plan Lab 5, including the five-table database schema,
migration, seed data, RLS, server routes, UI states, and security checks.
I did not use Gemini.

ChatGPT suggested the `properties`, `sponsors`, `property_sponsors`,
`profiles`, and `inquiries` tables, default-deny RLS, least-privilege grants,
and server-only use of the Supabase service-role key. I reviewed and approved
these decisions and retained the existing JSON Schema for listing validation.
Copilot in VS Code assisted with implementation and documentation.

Lint, TypeScript, and all 11 unit tests passed. Migration, seed, RLS, and
database integration tests remain unverified because Docker Desktop was
unavailable. No hosted or production database was modified.

The implementation was committed as `5005380` and pushed on
`feature/database`. A separate worktree upgraded Next.js to 16.5.1 and passed
the build and zero-vulnerability audit; that upgrade was not merged.