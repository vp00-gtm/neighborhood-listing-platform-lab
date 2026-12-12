import type { Database } from "../src/types/database.types";

type SponsorInsert = Database["public"]["Tables"]["sponsors"]["Insert"];

export const lab6SeedReferenceTime = new Date();

function utcDayOffset(offset: number, endOfDay = false): string {
  const reference = lab6SeedReferenceTime;
  const day = Date.UTC(
    reference.getUTCFullYear(),
    reference.getUTCMonth(),
    reference.getUTCDate() + offset,
  );
  return new Date(day + (endOfDay ? 86_399_999 : 0)).toISOString();
}

const activeCampaign = {
  campaign_start_at: utcDayOffset(-30),
  campaign_end_at: utcDayOffset(30, true),
};
const expiredCampaign = {
  campaign_start_at: utcDayOffset(-90),
  campaign_end_at: utcDayOffset(-60, true),
};
const futureCampaign = {
  campaign_start_at: utcDayOffset(30),
  campaign_end_at: utcDayOffset(60, true),
};

export type Lab6SponsorSeed = SponsorInsert & { property_id: string };

export const lab6SponsorSeedScenarios = [
  {
    property_id: "maple-court-apartment",
    sponsor_id: "lab6-unapproved-demo",
    business_name: "Lab 6 Unapproved Demo",
    website_url: "https://example.com/lab6-unapproved",
    business_category: "community-services",
    is_approved: false,
    is_active: true,
    placements: ["home-banner", "property-card"],
    ...activeCampaign,
    approved_zip_codes: ["00001"],
    approved_latitude: null,
    approved_longitude: null,
    geographic_radius_miles: 0,
    priority: 100,
  },
  {
    property_id: "maple-court-apartment",
    sponsor_id: "lab6-inactive-demo",
    business_name: "Lab 6 Inactive Demo",
    website_url: "https://example.com/lab6-inactive",
    business_category: "home-services",
    is_approved: true,
    is_active: false,
    placements: ["home-banner", "property-card"],
    ...activeCampaign,
    approved_zip_codes: ["00001"],
    approved_latitude: null,
    approved_longitude: null,
    geographic_radius_miles: 0,
    priority: 90,
  },
  {
    property_id: "maple-court-apartment",
    sponsor_id: "lab6-expired-demo",
    business_name: "Lab 6 Expired Campaign Demo",
    website_url: "https://example.com/lab6-expired",
    business_category: "food-and-drink",
    is_approved: true,
    is_active: true,
    placements: ["home-banner", "property-card"],
    ...expiredCampaign,
    approved_zip_codes: ["00001"],
    approved_latitude: null,
    approved_longitude: null,
    geographic_radius_miles: 0,
    priority: 80,
  },
  {
    property_id: "maple-court-apartment",
    sponsor_id: "lab6-future-demo",
    business_name: "Lab 6 Future Campaign Demo",
    website_url: "https://example.com/lab6-future",
    business_category: "community-services",
    is_approved: true,
    is_active: true,
    placements: ["home-banner", "property-card"],
    ...futureCampaign,
    approved_zip_codes: ["00001"],
    approved_latitude: null,
    approved_longitude: null,
    geographic_radius_miles: 0,
    priority: 70,
  },
  {
    property_id: "maple-court-apartment",
    sponsor_id: "lab6-radius-only-demo",
    business_name: "Lab 6 Radius-Only Demo",
    website_url: "https://example.com/lab6-radius-only",
    business_category: "home-services",
    is_approved: true,
    is_active: true,
    placements: ["home-banner", "property-card"],
    ...activeCampaign,
    approved_zip_codes: [],
    approved_latitude: 40.01,
    approved_longitude: -73.01,
    geographic_radius_miles: 2,
    priority: 25,
  },
  {
    property_id: "maple-court-apartment",
    sponsor_id: "lab6-outside-radius-demo",
    business_name: "Lab 6 Outside-Radius Demo",
    website_url: "https://example.com/lab6-outside-radius",
    business_category: "food-and-drink",
    is_approved: true,
    is_active: true,
    placements: ["home-banner", "property-card"],
    ...activeCampaign,
    approved_zip_codes: [],
    approved_latitude: 41,
    approved_longitude: -74,
    geographic_radius_miles: 2,
    priority: 50,
  },
] satisfies readonly Lab6SponsorSeed[];

export function toLab6SponsorCandidate(
  sponsor: Lab6SponsorSeed,
): import("../src/lib/sponsor-selection").SponsorCandidate {
  return {
    sponsor_id: sponsor.sponsor_id,
    is_approved: sponsor.is_approved ?? false,
    is_active: sponsor.is_active ?? false,
    placements: sponsor.placements ?? [],
    campaign_start_at: sponsor.campaign_start_at ?? "",
    campaign_end_at: sponsor.campaign_end_at ?? "",
    approved_zip_codes: sponsor.approved_zip_codes ?? [],
    approved_latitude: sponsor.approved_latitude ?? undefined,
    approved_longitude: sponsor.approved_longitude ?? undefined,
    geographic_radius_miles: sponsor.geographic_radius_miles ?? 0,
    priority: sponsor.priority ?? 0,
  };
}
