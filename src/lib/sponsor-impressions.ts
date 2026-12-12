import type { SponsorPlacement } from "@/lib/sponsor-selection";

export interface SponsorImpressionRequest {
  sponsor_id: string;
  property_id: string;
  placement: SponsorPlacement;
}

export interface SponsorImpression {
  sponsor_id: string;
  placement: SponsorPlacement;
  timestamp: string;
  coarse_page_context: "property-listings";
}

const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const allowedRequestKeys = ["sponsor_id", "property_id", "placement"];

export function isValidSponsorImpressionRequest(
  value: unknown,
): value is SponsorImpressionRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  if (
    Object.keys(record).length !== allowedRequestKeys.length ||
    Object.keys(record).some((key) => !allowedRequestKeys.includes(key))
  ) {
    return false;
  }

  return (
    typeof record.sponsor_id === "string" &&
    idPattern.test(record.sponsor_id) &&
    typeof record.property_id === "string" &&
    idPattern.test(record.property_id) &&
    (record.placement === "home-banner" ||
      record.placement === "property-card")
  );
}

export function createSponsorImpression(
  request: SponsorImpressionRequest,
  timestamp: Date = new Date(),
): SponsorImpression {
  return {
    sponsor_id: request.sponsor_id,
    placement: request.placement,
    timestamp: timestamp.toISOString(),
    coarse_page_context: "property-listings",
  };
}
