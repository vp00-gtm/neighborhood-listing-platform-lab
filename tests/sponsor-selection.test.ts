import assert from "node:assert/strict";
import test from "node:test";
import {
  FALLBACK_HOUSE_MESSAGE,
  selectSponsor,
  type SponsorCandidate,
} from "../src/lib/sponsor-selection";
import { validateSponsorRedirect } from "../src/lib/sponsor-redirect";
import {
  createSponsorImpression,
  isValidSponsorImpressionRequest,
} from "../src/lib/sponsor-impressions";
import {
  lab6SeedReferenceTime,
  lab6SponsorSeedScenarios,
  toLab6SponsorCandidate,
} from "../scripts/lab6-sponsor-seed-data";
import propertySeed from "../data/seed/properties.json";

const now = new Date("2026-12-12T12:00:00.000Z");

function candidate(
  overrides: Partial<SponsorCandidate> = {},
): SponsorCandidate {
  return {
    sponsor_id: "sponsor-a",
    is_approved: true,
    is_active: true,
    placements: ["home-banner"],
    campaign_start_at: "2025-01-01T00:00:00.000Z",
    campaign_end_at: "2035-12-31T23:59:59.999Z",
    approved_zip_codes: ["00001"],
    geographic_radius_miles: 10,
    priority: 10,
    ...overrides,
  };
}

test("selects an exact ZIP match", () => {
  const result = selectSponsor(
    { placement: "home-banner", zipCode: "00001" },
    [candidate()],
    now,
  );
  assert.equal(result.sponsor?.sponsor_id, "sponsor-a");
});

test("accepts campaign start and end dates inclusively", () => {
  const result = selectSponsor(
    { placement: "home-banner", zipCode: "00001" },
    [
      candidate({
        campaign_start_at: now.toISOString(),
        campaign_end_at: now.toISOString(),
      }),
    ],
    now,
  );
  assert.equal(result.sponsor?.sponsor_id, "sponsor-a");
});

test("selects a sponsor within an approved geographic radius", () => {
  const result = selectSponsor(
    { placement: "home-banner", zipCode: "00002", latitude: 40, longitude: -73 },
    [
      candidate({
        approved_zip_codes: [],
        approved_latitude: 40.01,
        approved_longitude: -73.01,
        geographic_radius_miles: 2,
      }),
    ],
    now,
  );
  assert.equal(result.sponsor?.sponsor_id, "sponsor-a");
});

test("rejects a sponsor outside its approved geographic radius", () => {
  const result = selectSponsor(
    { placement: "home-banner", zipCode: "00002", latitude: 40, longitude: -73 },
    [
      candidate({
        approved_zip_codes: [],
        approved_latitude: 41,
        approved_longitude: -74,
        geographic_radius_miles: 2,
      }),
    ],
    now,
  );
  assert.equal(result.sponsor, null);
});

test("selects a sponsor for a supported property-card placement", () => {
  const result = selectSponsor(
    { placement: "property-card", zipCode: "00001" },
    [candidate({ placements: ["property-card"] })],
    now,
  );
  assert.equal(result.sponsor?.sponsor_id, "sponsor-a");
});

test("rejects inactive, expired, unapproved, and future sponsors", () => {
  const rejected = [
    candidate({ sponsor_id: "inactive", is_active: false }),
    candidate({
      sponsor_id: "expired",
      campaign_end_at: "2026-12-11T23:59:59.999Z",
    }),
    candidate({ sponsor_id: "unapproved", is_approved: false }),
    candidate({
      sponsor_id: "future",
      campaign_start_at: "2027-01-01T00:00:00.000Z",
    }),
  ];
  const result = selectSponsor(
    { placement: "home-banner", zipCode: "00001" },
    rejected,
    now,
  );
  assert.equal(result.sponsor, null);
});

test("seed scenarios preserve the exact-ZIP winner with property coordinates", () => {
  const property = propertySeed.properties[0];
  const result = selectSponsor(
    {
      placement: "home-banner",
      zipCode: property.zip_code,
      latitude: property.latitude,
      longitude: property.longitude,
    },
    [
      candidate({
        sponsor_id: "clover-key-home-repair",
        priority: 30,
      }),
      ...lab6SponsorSeedScenarios.map(toLab6SponsorCandidate),
    ],
    lab6SeedReferenceTime,
  );

  assert.equal(result.sponsor?.sponsor_id, "clover-key-home-repair");
});

test("seed scenarios demonstrate radius-only selection for a seeded property", () => {
  const property = propertySeed.properties[0];
  const nearbyContext = {
    placement: "home-banner" as const,
    zipCode: property.zip_code,
    latitude: property.latitude,
    longitude: property.longitude,
  };

  const nearbyResult = selectSponsor(
    nearbyContext,
    lab6SponsorSeedScenarios
      .filter((sponsor) => sponsor.sponsor_id === "lab6-radius-only-demo")
      .map(toLab6SponsorCandidate),
    lab6SeedReferenceTime,
  );
  assert.equal(nearbyResult.sponsor?.sponsor_id, "lab6-radius-only-demo");

  const outsideResult = selectSponsor(
    nearbyContext,
    lab6SponsorSeedScenarios
      .filter((sponsor) => sponsor.sponsor_id === "lab6-outside-radius-demo")
      .map(toLab6SponsorCandidate),
    lab6SeedReferenceTime,
  );
  assert.equal(outsideResult.sponsor, null);
});

test("uses priority and sponsor ID as an explainable deterministic tie-breaker", () => {
  const result = selectSponsor(
    { placement: "home-banner", zipCode: "00001" },
    [
      candidate({ sponsor_id: "zebra", priority: 20 }),
      candidate({ sponsor_id: "alpha", priority: 20 }),
    ],
    now,
  );
  assert.equal(result.sponsor?.sponsor_id, "alpha");
});

test("returns no match for missing ZIP, invalid geography, wrong placement, or empty data", () => {
  assert.equal(
    selectSponsor(
      { placement: "home-banner", zipCode: "" },
      [candidate()],
      now,
    ).sponsor,
    null,
  );
  assert.equal(
    selectSponsor(
      { placement: "home-banner", zipCode: "00001", latitude: Number.NaN },
      [candidate()],
      now,
    ).sponsor,
    null,
  );
  assert.equal(
    selectSponsor(
      { placement: "home-banner", zipCode: "00001" },
      [],
      now,
    ).sponsor,
    null,
  );
  assert.equal(
    selectSponsor(
      { placement: "home-banner", zipCode: "00001" },
      [candidate({ approved_zip_codes: ["00002"] })],
      now,
    ).sponsor,
    null,
  );
  assert.equal(
    selectSponsor(
      { placement: "home-banner", zipCode: "00001" },
      [candidate({ placements: [] })],
      now,
    ).sponsor,
    null,
  );
  assert.ok(FALLBACK_HOUSE_MESSAGE.length > 0);
});

test("redirect requires the selected, eligible sponsor and safe destination", () => {
  const approved: SponsorCandidate & { website_url: string } = {
    ...candidate(),
    sponsor_id: "approved",
    website_url: "https://example.com/community",
  };
  const context = { placement: "home-banner" as const, zipCode: "00001" };
  const radiusContext = {
    ...context,
    latitude: 40,
    longitude: -73,
  };
  const radiusEligibleSponsor = {
    ...approved,
    approved_zip_codes: [],
    approved_latitude: 40.01,
    approved_longitude: -73.01,
    geographic_radius_miles: 2,
  };

  assert.equal(
    validateSponsorRedirect(approved, context, true, now).ok,
    true,
  );
  assert.equal(
    validateSponsorRedirect(
      radiusEligibleSponsor,
      radiusContext,
      true,
      now,
    ).ok,
    true,
  );
  assert.equal(
    validateSponsorRedirect(
      { ...approved, website_url: "javascript:alert(1)" },
      context,
      true,
      now,
    ).ok,
    false,
  );
  assert.equal(
    validateSponsorRedirect(
      { ...approved, website_url: "http://example.com" },
      context,
      true,
      now,
    ).ok,
    false,
  );
  assert.equal(
    validateSponsorRedirect(
      { ...approved, is_approved: false },
      context,
      true,
      now,
    ).ok,
    false,
  );
  assert.equal(
    validateSponsorRedirect(
      { ...approved, website_url: "https://127.0.0.1/private" },
      context,
      true,
      now,
    ).ok,
    false,
  );
  assert.equal(
    validateSponsorRedirect(
      { ...approved, website_url: "https://100.64.0.1/" },
      context,
      true,
      now,
    ).ok,
    false,
  );
  assert.equal(
    validateSponsorRedirect(
      { ...approved, website_url: "https://8.8.8.8/" },
      context,
      true,
      now,
    ).ok,
    false,
  );
  assert.equal(
    validateSponsorRedirect(
      { ...approved, website_url: "https://[::1]/" },
      context,
      true,
      now,
    ).ok,
    false,
  );
  assert.equal(
    validateSponsorRedirect(approved, context, false, now).ok,
    false,
  );
  assert.equal(
    validateSponsorRedirect(
      approved,
      { ...context, zipCode: "00002" },
      true,
      now,
    ).ok,
    false,
  );
  assert.equal(validateSponsorRedirect(null, context, false, now).ok, false);
});

test("accepts impression request fields and rejects client-supplied tracking data", () => {
  assert.equal(
    isValidSponsorImpressionRequest({
      sponsor_id: "sponsor-a",
      property_id: "property-a",
      placement: "home-banner",
    }),
    true,
  );
  assert.equal(
    isValidSponsorImpressionRequest({
      sponsor_id: "sponsor-a",
      property_id: "property-a",
      placement: "home-banner",
      timestamp: "1900-01-01T00:00:00.000Z",
    }),
    false,
  );
  assert.equal(
    isValidSponsorImpressionRequest({
      sponsor_id: "sponsor-a",
      property_id: "property-a",
      placement: "home-banner",
      ip_address: "192.0.2.1",
    }),
    false,
  );
  assert.deepEqual(
    createSponsorImpression(
      {
        sponsor_id: "sponsor-a",
        property_id: "property-a",
        placement: "home-banner",
      },
      now,
    ),
    {
      sponsor_id: "sponsor-a",
      placement: "home-banner",
      timestamp: now.toISOString(),
      coarse_page_context: "property-listings",
    },
  );
});
