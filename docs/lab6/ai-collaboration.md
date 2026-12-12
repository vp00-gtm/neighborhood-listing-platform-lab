# Lab 6 AI Collaboration Record

## ChatGPT Review

### Prompt to submit

> Act as an adversarial tester for my Lab 6 contextual sponsor-selection
> function. Review the sponsor eligibility rules, deterministic selection
> logic, database query, disclosure UI, impression tracking, and safe redirect
> route.
>
> Generate edge cases involving:
>
> - Exact ZIP matches.
> - Nearby geographic matches.
> - ZIP codes outside the approved radius.
> - Campaign start and expiration dates.
> - Inactive and unapproved sponsors.
> - Empty candidate lists.
> - Tied sponsor priorities.
> - Missing or invalid geographic information.
> - Unsafe URLs and unapproved destinations.
> - Unexpected or malformed input.
>
> Identify potential bugs, security problems, and missing tests.
>
> Do not propose user profiling, sensitive personal information, or
> discriminatory housing targeting.
>
> For each finding, explain why it matters and suggest a test that could verify
> it.

### Actual ChatGPT response

**Pending.** The student has not provided the response yet. No ChatGPT review is
claimed in this record.

### Useful findings

- Pending actual response and student review.

### Accepted recommendations and related tests

- Pending actual response and student review.

### Rejected recommendations and reasons

- Pending actual response and student review.

## Gemini Review

### Prompt to submit

> Act as an independent adversarial code reviewer for my Lab 6 deterministic
> sponsor selector.
>
> Evaluate whether the sponsor selection is predictable, explainable, and
> based only on objective eligibility rules.
>
> Look for edge cases involving dates, ZIP codes, geographic radius, empty
> data, priority ties, inactive sponsors, unapproved sponsors, and unsafe
> redirect destinations.
>
> Identify missing automated tests, potential database issues, and security
> concerns.
>
> Do not suggest sensitive profiling, personal data collection, or
> discriminatory housing targeting.
>
> Provide specific recommendations and explain how each recommendation could
> be tested.

### Actual Gemini response

**Pending.** The student has not provided the response yet. No Gemini review is
claimed in this record.

### Useful findings

- Pending actual response and student review.

### Accepted recommendations and related tests

- Pending actual response and student review.

### Rejected recommendations and reasons

- Pending actual response and student review.

## Comparing reviews and verifying suggestions

Complete this section after both actual responses have been supplied and
reviewed. Do not copy suggestions here before checking them against the code
and assignment.

- Overlapping recommendations: **pending.**
- Valid suggestions to implement: **pending.**
- Suggestions rejected as incorrect, unnecessary, or out of scope, with
  reasons: **pending.**
- Tests added or changed for accepted suggestions: **pending.**
- Commands run and actual results: **pending.**

Existing automated tests are in
[`tests/sponsor-selection.test.ts`](../../tests/sponsor-selection.test.ts).
They currently cover exact ZIP, radius selection, inactive/expired/
unapproved/future sponsors, deterministic tie-breaking, invalid ZIP/geography,
wrong placement, empty candidates, unsafe redirects, and impression payload
request/server-event fields. The adversarial findings below were generated in
this Copilot-assisted session; they are not responses from an external ChatGPT
or Gemini account.

## Additional adversarial review in this session

### Findings and disposition

1. **Property-card sponsors bypassed eligibility and redirect checks and had
   no clear disclosure.** Fixed by selecting one eligible `property-card`
   sponsor, displaying `Sponsored`, and routing clicks through the
   server-validated sponsor route.
2. **The redirect accepted a sponsor ID without property/geographic context.**
   Fixed by requiring a property ID, verifying the approved property-sponsor
   link, and re-running selection against the property's ZIP and requested
   placement before redirecting.
3. **The public property-sponsor RLS policy did not explicitly require sponsor
   approval.** The Lab 6 migration now recreates that policy with both active
   and approved checks. This SQL fix is **not database-verified** because local
   Supabase is unavailable.
4. **The redirect checked only a subset of private/reserved IP destinations.**
   The validator now rejects IPv6 literals, a broader set of reserved IPv4
   ranges, and local/test-only hostnames. The route only uses the destination
   stored on the sponsor record; it does not accept a browser-provided URL.
5. **Impression requests trusted client-supplied timestamps and sponsor IDs.**
   The endpoint now accepts only sponsor ID, property ID, and placement,
   verifies eligibility and linkage, and creates the timestamp and coarse
   context on the server. It logs the minimal event and does not persist it.
6. **Eligibility fields were not checked in the API response contract.**
   Runtime validation now rejects unsupported placements, malformed ZIP lists,
   invalid coordinate pairs/ranges, invalid radius values, and invalid
   priorities.
7. **Radius matching was not reachable through live property contexts.**
   Property records and queries supplied ZIP codes only. Fixed by adding
   optional validated property coordinates and passing them through selector,
   redirect, and impression checks. Existing rows without coordinates continue
   to use exact ZIP matching. The migration and database flow remain
   unverified.
8. **The property-card `Local Partner` label could be mistaken for an
   unsponsored endorsement.** Changed the disclosure to the unambiguous
   `Sponsored` label.

### Tests and verification

Focused tests cover inclusive campaign boundaries, radius rejection,
property-card placement, redirect eligibility/linkage and unsafe hosts,
malformed eligibility fields, server-generated impression data, synthetic
seed outcomes, and property-coordinate validation. `npm test` passes 27 tests;
`npm run lint`, `npx tsc --noEmit`, and `npm run build` passed after the
coordinate changes. The RLS migration and database-backed coordinate flow
still require execution against a database before they can be confirmed.

These are findings from the current assistant review, not external ChatGPT or
Gemini responses. The student must still submit the prompts above to those
tools if the assignment requires both external consultations.

## Student verification and Git record

- Database migration, seed, and EXPLAIN execution: **not verified; local
  database tools/configuration are unavailable.** See the status in
  [`README.md`](./README.md).
- Relevant commit: **not created; commit/push require the student's approval.**
