import type { Property } from "@/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const allowedAmenities: readonly string[] = [
  "air-conditioning",
  "balcony",
  "bike-storage",
  "dishwasher",
  "in-unit-laundry",
  "off-street-parking",
  "pet-friendly",
  "shared-garden",
];
const sponsorCategories: readonly string[] = [
  "community-services",
  "food-and-drink",
  "home-services",
];
const sponsorPlacements: readonly string[] = ["home-banner", "property-card"];
const zipPattern = /^[0-9]{5}$/;

function isOptionalStringOrNull(
  value: Record<string, unknown>,
  key: string,
): boolean {
  return (
    !(key in value) ||
    value[key] === null ||
    typeof value[key] === "string"
  );
}

function hasValidCoordinates(value: Record<string, unknown>): boolean {
  const hasLatitude = "latitude" in value;
  const hasLongitude = "longitude" in value;

  if (!hasLatitude && !hasLongitude) return true;

  return (
    typeof value.latitude === "number" &&
    Number.isFinite(value.latitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    typeof value.longitude === "number" &&
    Number.isFinite(value.longitude) &&
    value.longitude >= -180 &&
    value.longitude <= 180
  );
}

function isValidSponsorEligibility(value: Record<string, unknown>): boolean {
  const coordinatesPresent =
    "approved_latitude" in value || "approved_longitude" in value;
  const latitude = value.approved_latitude;
  const longitude = value.approved_longitude;
  const coordinatesValid =
    !coordinatesPresent ||
    (latitude === null && longitude === null) ||
    (typeof latitude === "number" &&
      Number.isFinite(latitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      typeof longitude === "number" &&
      Number.isFinite(longitude) &&
      longitude >= -180 &&
      longitude <= 180);

  return (
    (!("is_approved" in value) || typeof value.is_approved === "boolean") &&
    (!("is_active" in value) || typeof value.is_active === "boolean") &&
    (!("placements" in value) ||
      (Array.isArray(value.placements) &&
        value.placements.every(
          (placement) =>
            typeof placement === "string" &&
            sponsorPlacements.includes(placement),
        ))) &&
    isOptionalStringOrNull(value, "campaign_start_at") &&
    isOptionalStringOrNull(value, "campaign_end_at") &&
    (!("approved_zip_codes" in value) ||
      (Array.isArray(value.approved_zip_codes) &&
        value.approved_zip_codes.every(
          (zip) => typeof zip === "string" && zipPattern.test(zip),
        ))) &&
    coordinatesValid &&
    (!("geographic_radius_miles" in value) ||
      (typeof value.geographic_radius_miles === "number" &&
        Number.isFinite(value.geographic_radius_miles) &&
        value.geographic_radius_miles >= 0)) &&
    (!("priority" in value) ||
      (typeof value.priority === "number" &&
        Number.isInteger(value.priority)))
  );
}

function isSponsor(value: unknown): value is Property["local_sponsors"][number] {
  return (
    isRecord(value) &&
    typeof value.sponsor_id === "string" &&
    typeof value.business_name === "string" &&
    typeof value.website_url === "string" &&
    typeof value.business_category === "string" &&
    sponsorCategories.includes(value.business_category) &&
    isValidSponsorEligibility(value)
  );
}

function isProperty(value: unknown): value is Property {
  if (!isRecord(value) || !isRecord(value.address)) {
    return false;
  }

  return (
    typeof value.property_id === "string" &&
    typeof value.title === "string" &&
    typeof value.address.street === "string" &&
    typeof value.address.city === "string" &&
    typeof value.address.state === "string" &&
    hasValidCoordinates(value) &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    typeof value.bedrooms === "number" &&
    Number.isInteger(value.bedrooms) &&
    typeof value.bathrooms === "number" &&
    Number.isFinite(value.bathrooms) &&
    typeof value.square_feet === "number" &&
    Number.isInteger(value.square_feet) &&
    typeof value.zip_code === "string" &&
    typeof value.image_path === "string" &&
    typeof value.image_alt === "string" &&
    typeof value.source_note === "string" &&
    Array.isArray(value.amenities) &&
    value.amenities.every(
      (amenity) =>
        typeof amenity === "string" && allowedAmenities.includes(amenity),
    ) &&
    Array.isArray(value.local_sponsors) &&
    value.local_sponsors.every(isSponsor)
  );
}

export function readPropertiesResponse(value: unknown): Property[] {
  if (!isRecord(value) || !Array.isArray(value.properties)) {
    throw new Error("The listings response has an invalid shape.");
  }

  const properties = value.properties;
  if (!properties.every(isProperty)) {
    throw new Error("The listings response contains an invalid property.");
  }

  return properties;
}
