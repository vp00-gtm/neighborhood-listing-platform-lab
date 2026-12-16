import type { Sponsor } from "@/types";

export type SponsorPlacement = "home-banner" | "property-card";

export interface SponsorSelectionContext {
  placement: SponsorPlacement;
  zipCode: string;
  latitude?: number;
  longitude?: number;
}

export interface SponsorCandidate {
  sponsor_id: string;
  is_approved: boolean;
  is_active: boolean;
  placements: readonly SponsorPlacement[];
  campaign_start_at: string;
  campaign_end_at: string;
  approved_zip_codes: readonly string[];
  approved_latitude?: number;
  approved_longitude?: number;
  geographic_radius_miles: number;
  priority: number;
}

export function toSponsorCandidate(sponsor: Sponsor): SponsorCandidate {
  return {
    sponsor_id: sponsor.sponsor_id,
    is_approved: sponsor.is_approved === true,
    is_active: sponsor.is_active === true,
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

export interface SponsorSelectionResult {
  sponsor: SponsorCandidate | null;
  reason: "selected" | "no-match";
}

export const FALLBACK_HOUSE_MESSAGE =
  "Discover more local resources in your neighborhood.";

const zipPattern = /^[0-9]{5}$/;

function validCoordinate(value: number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidContext(context: SponsorSelectionContext): boolean {
  if (
    !context ||
    (context.placement !== "home-banner" &&
      context.placement !== "property-card")
  ) {
    return false;
  }
  if (!zipPattern.test(context.zipCode)) return false;

  if (context.latitude === undefined && context.longitude === undefined) {
    return true;
  }
  if (
    !validCoordinate(context.latitude) ||
    !validCoordinate(context.longitude)
  ) {
    return false;
  }
  return (
    context.latitude >= -90 &&
    context.latitude <= 90 &&
    context.longitude >= -180 &&
    context.longitude <= 180
  );
}

function haversineMiles(
  latitude1: number,
  longitude1: number,
  latitude2: number,
  longitude2: number,
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDistance = toRadians(latitude2 - latitude1);
  const longitudeDistance = toRadians(longitude2 - longitude1);
  const startLatitude = toRadians(latitude1);
  const endLatitude = toRadians(latitude2);

  const haversine =
    Math.sin(latitudeDistance / 2) ** 2 +
    Math.cos(startLatitude) *
      Math.cos(endLatitude) *
      Math.sin(longitudeDistance / 2) ** 2;

  return 3958.7613 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export function selectSponsor(
  context: SponsorSelectionContext,
  candidates: readonly SponsorCandidate[],
  now: Date = new Date(),
): SponsorSelectionResult {
  if (
    !isValidContext(context) ||
    !Array.isArray(candidates) ||
    !Number.isFinite(now.getTime())
  ) {
    return { sponsor: null, reason: "no-match" };
  }

  const eligible = candidates
    .filter((candidate) => {
      if (
        !candidate ||
        !candidate.is_approved ||
        !candidate.is_active ||
        !candidate.placements.includes(context.placement)
      ) {
        return false;
      }

      const start = new Date(candidate.campaign_start_at);
      const end = new Date(candidate.campaign_end_at);
      if (
        !Number.isFinite(start.getTime()) ||
        !Number.isFinite(end.getTime()) ||
        now < start ||
        now > end
      ) {
        return false;
      }

      if (candidate.approved_zip_codes.includes(context.zipCode)) {
        return true;
      }

      if (
        validCoordinate(context.latitude) &&
        validCoordinate(context.longitude) &&
        validCoordinate(candidate.approved_latitude) &&
        validCoordinate(candidate.approved_longitude) &&
        Number.isFinite(candidate.geographic_radius_miles) &&
        candidate.geographic_radius_miles >= 0
      ) {
        return (
          haversineMiles(
            context.latitude,
            context.longitude,
            candidate.approved_latitude,
            candidate.approved_longitude,
          ) <= candidate.geographic_radius_miles
        );
      }

      return false;
    })
    .sort((left, right) => {
      const priorityDifference = right.priority - left.priority;
      if (priorityDifference !== 0) return priorityDifference;

      if (validCoordinate(context.latitude) && validCoordinate(context.longitude)) {
        const leftDistance =
          validCoordinate(left.approved_latitude) &&
          validCoordinate(left.approved_longitude)
            ? haversineMiles(
                context.latitude,
                context.longitude,
                left.approved_latitude,
                left.approved_longitude,
              )
            : Number.POSITIVE_INFINITY;
        const rightDistance =
          validCoordinate(right.approved_latitude) &&
          validCoordinate(right.approved_longitude)
            ? haversineMiles(
                context.latitude,
                context.longitude,
                right.approved_latitude,
                right.approved_longitude,
              )
            : Number.POSITIVE_INFINITY;
        if (leftDistance !== rightDistance) {
          return leftDistance - rightDistance;
        }
      }

      return left.sponsor_id.localeCompare(right.sponsor_id);
    });

  return eligible[0]
    ? { sponsor: eligible[0], reason: "selected" }
    : { sponsor: null, reason: "no-match" };
}
