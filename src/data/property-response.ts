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

function isSponsor(value: unknown): value is Property["local_sponsors"][number] {
  return (
    isRecord(value) &&
    typeof value.sponsor_id === "string" &&
    typeof value.business_name === "string" &&
    typeof value.website_url === "string" &&
    typeof value.business_category === "string" &&
    sponsorCategories.includes(value.business_category)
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
