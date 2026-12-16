import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import {
  selectSponsor,
  type SponsorCandidate,
  type SponsorPlacement,
} from "@/lib/sponsor-selection";

type Client = SupabaseClient<Database>;

export type SponsorPlacementAccess =
  | {
      ok: true;
      zipCode: string;
      latitude: number | undefined;
      longitude: number | undefined;
      selectedForPlacement: boolean;
      sponsor: SponsorCandidate & { website_url: string };
    }
  | { ok: false; kind: "not-found" }
  | { ok: false; kind: "database"; code: string };

export async function loadSponsorPlacementAccess(
  supabase: Client,
  propertyId: string,
  sponsorId: string,
  placement: SponsorPlacement,
): Promise<SponsorPlacementAccess> {
  const [propertyResult, linkResult] = await Promise.all([
    supabase
      .from("properties")
      .select("property_id,zip_code,latitude,longitude")
      .eq("property_id", propertyId)
      .eq("is_approved", true)
      .maybeSingle(),
    supabase
      .from("property_sponsors")
      .select("property_id,sponsor_id")
      .eq("property_id", propertyId)
      .order("sponsor_id"),
  ]);

  const error = propertyResult.error ?? linkResult.error;
  if (error) {
    return { ok: false, kind: "database", code: error.code };
  }

  if (!propertyResult.data) {
    return { ok: false, kind: "not-found" };
  }

  const sponsorIds = [
    ...new Set((linkResult.data ?? []).map((link) => link.sponsor_id)),
  ];
  if (!sponsorIds.includes(sponsorId)) {
    return { ok: false, kind: "not-found" };
  }

  const sponsorsResult = await supabase
    .from("sponsors")
    .select(
      "sponsor_id,website_url,is_approved,is_active,placements,campaign_start_at,campaign_end_at,approved_zip_codes,approved_latitude,approved_longitude,geographic_radius_miles,priority",
    )
    .in("sponsor_id", sponsorIds);

  if (sponsorsResult.error) {
    return {
      ok: false,
      kind: "database",
      code: sponsorsResult.error.code,
    };
  }

  const candidates: (SponsorCandidate & { website_url: string })[] =
    sponsorsResult.data.map((sponsor) => ({
      sponsor_id: sponsor.sponsor_id,
      website_url: sponsor.website_url,
      is_approved: sponsor.is_approved,
      is_active: sponsor.is_active,
      placements: sponsor.placements,
      campaign_start_at: sponsor.campaign_start_at ?? "",
      campaign_end_at: sponsor.campaign_end_at ?? "",
      approved_zip_codes: sponsor.approved_zip_codes,
      approved_latitude: sponsor.approved_latitude ?? undefined,
      approved_longitude: sponsor.approved_longitude ?? undefined,
      geographic_radius_miles: sponsor.geographic_radius_miles,
      priority: sponsor.priority,
    }));
  const sponsor = candidates.find((candidate) => candidate.sponsor_id === sponsorId);
  if (!sponsor) {
    return { ok: false, kind: "not-found" };
  }

  const selectedSponsorId = selectSponsor(
    {
      placement,
      zipCode: propertyResult.data.zip_code,
      latitude: propertyResult.data.latitude ?? undefined,
      longitude: propertyResult.data.longitude ?? undefined,
    },
    candidates,
  ).sponsor?.sponsor_id;

  return {
    ok: true,
    zipCode: propertyResult.data.zip_code,
    latitude: propertyResult.data.latitude ?? undefined,
    longitude: propertyResult.data.longitude ?? undefined,
    selectedForPlacement: selectedSponsorId === sponsorId,
    sponsor,
  };
}
