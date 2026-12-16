import type { SupabaseClient } from "@supabase/supabase-js";
import { isPropertyRecord } from "@/data/property-validation";
import type { Database } from "@/types/database.types";
import type { Property, Sponsor } from "@/types/property-schema.generated";

type Client = SupabaseClient<Database>;
type PropertyRow = Database["public"]["Tables"]["properties"]["Row"];
type PropertySponsorRow =
  Database["public"]["Tables"]["property_sponsors"]["Row"];
type PublicPropertyRow = Pick<
  PropertyRow,
  | "property_id"
  | "title"
  | "street"
  | "city"
  | "state"
  | "zip_code"
  | "latitude"
  | "longitude"
  | "price"
  | "bedrooms"
  | "bathrooms"
  | "square_feet"
  | "amenities"
  | "image_path"
  | "image_alt"
  | "source_note"
>;
type OwnerPropertyRow = PublicPropertyRow &
  Pick<PropertyRow, "owner_id" | "is_approved">;
type SponsorLink = Pick<PropertySponsorRow, "property_id" | "sponsor_id">;

type DatabaseFailure = {
  ok: false;
  kind: "database";
  code: string;
};

type InvalidDataFailure = {
  ok: false;
  kind: "invalid-data";
};

type SponsorLoadResult =
  | { ok: true; sponsorsByProperty: Map<string, Sponsor[]> }
  | DatabaseFailure
  | InvalidDataFailure;

function toProperty(row: PublicPropertyRow, sponsors: Sponsor[]): Property | null {
  if ((row.latitude === null) !== (row.longitude === null)) {
    return null;
  }

  const property = {
    property_id: row.property_id,
    title: row.title,
    address: {
      street: row.street,
      city: row.city,
      state: row.state,
    },
    ...(row.latitude !== null && row.longitude !== null
      ? { latitude: row.latitude, longitude: row.longitude }
      : {}),
    price: row.price,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    square_feet: row.square_feet,
    amenities: row.amenities,
    zip_code: row.zip_code,
    local_sponsors: sponsors,
    image_path: row.image_path,
    image_alt: row.image_alt,
    source_note: row.source_note,
  };

  return isPropertyRecord(property) ? property : null;
}

async function loadSponsorsByProperty(
  supabase: Client,
  propertyIds: string[],
): Promise<SponsorLoadResult> {
  const sponsorsByProperty = new Map<string, Sponsor[]>();
  if (propertyIds.length === 0) {
    return { ok: true, sponsorsByProperty };
  }

  const linksResult = await supabase
    .from("property_sponsors")
    .select("property_id,sponsor_id")
    .in("property_id", propertyIds)
    .order("sponsor_id");

  if (linksResult.error) {
    return {
      ok: false,
      kind: "database",
      code: linksResult.error.code,
    };
  }

  const links: SponsorLink[] = linksResult.data;
  const sponsorIds = [...new Set(links.map((link) => link.sponsor_id))];
  if (sponsorIds.length === 0) {
    return { ok: true, sponsorsByProperty };
  }

  const sponsorsResult = await supabase
    .from("sponsors")
    .select(
      "sponsor_id,business_name,website_url,business_category,is_active,is_approved,placements,campaign_start_at,campaign_end_at,approved_zip_codes,approved_latitude,approved_longitude,geographic_radius_miles,priority",
    )
    .in("sponsor_id", sponsorIds)
    .order("sponsor_id");

  if (sponsorsResult.error) {
    return {
      ok: false,
      kind: "database",
      code: sponsorsResult.error.code,
    };
  }

  const sponsors = new Map<string, Sponsor>();
  for (const row of sponsorsResult.data) {
    sponsors.set(row.sponsor_id, {
      sponsor_id: row.sponsor_id,
      business_name: row.business_name,
      website_url: row.website_url,
      business_category: row.business_category,
      is_approved: row.is_approved,
      is_active: row.is_active,
      placements: row.placements,
      campaign_start_at: row.campaign_start_at,
      campaign_end_at: row.campaign_end_at,
      approved_zip_codes: row.approved_zip_codes,
      approved_latitude: row.approved_latitude,
      approved_longitude: row.approved_longitude,
      geographic_radius_miles: row.geographic_radius_miles,
      priority: row.priority,
    });
  }

  for (const link of links) {
    const sponsor = sponsors.get(link.sponsor_id);
    if (!sponsor) {
      return { ok: false, kind: "invalid-data" };
    }

    const propertySponsors = sponsorsByProperty.get(link.property_id) ?? [];
    propertySponsors.push(sponsor);
    sponsorsByProperty.set(link.property_id, propertySponsors);
  }

  return { ok: true, sponsorsByProperty };
}

export async function getApprovedListings(
  supabase: Client,
): Promise<
  | { ok: true; properties: Property[] }
  | DatabaseFailure
  | InvalidDataFailure
> {
  const propertiesResult = await supabase
    .from("properties")
    .select(
      "property_id,title,street,city,state,zip_code,latitude,longitude,price,bedrooms,bathrooms,square_feet,amenities,image_path,image_alt,source_note",
    )
    .eq("is_approved", true)
    .order("property_id");

  if (propertiesResult.error) {
    return {
      ok: false,
      kind: "database",
      code: propertiesResult.error.code,
    };
  }

  const rows: PublicPropertyRow[] = propertiesResult.data;
  const sponsorsResult = await loadSponsorsByProperty(
    supabase,
    rows.map((row) => row.property_id),
  );
  if (!sponsorsResult.ok) {
    return sponsorsResult;
  }

  const properties: Property[] = [];
  for (const row of rows) {
    const property = toProperty(
      row,
      sponsorsResult.sponsorsByProperty.get(row.property_id) ?? [],
    );
    if (!property) {
      return { ok: false, kind: "invalid-data" };
    }
    properties.push(property);
  }

  return { ok: true, properties };
}

export async function getListingForOwnerEdit(
  supabase: Client,
  propertyId: string,
): Promise<
  | {
      ok: true;
      property: Property;
      ownerId: string | null;
      isApproved: boolean;
    }
  | { ok: true; property: null; ownerId: null; isApproved: null }
  | DatabaseFailure
  | InvalidDataFailure
> {
  const propertyResult = await supabase
    .from("properties")
    .select(
      "property_id,title,street,city,state,zip_code,latitude,longitude,price,bedrooms,bathrooms,square_feet,amenities,image_path,image_alt,source_note,owner_id,is_approved",
    )
    .eq("property_id", propertyId)
    .maybeSingle();

  if (propertyResult.error) {
    return {
      ok: false,
      kind: "database",
      code: propertyResult.error.code,
    };
  }

  if (!propertyResult.data) {
    return { ok: true, property: null, ownerId: null, isApproved: null };
  }

  const row: OwnerPropertyRow = propertyResult.data;
  const sponsorsResult = await loadSponsorsByProperty(supabase, [propertyId]);
  if (!sponsorsResult.ok) {
    return sponsorsResult;
  }

  const property = toProperty(
    row,
    sponsorsResult.sponsorsByProperty.get(propertyId) ?? [],
  );
  if (!property) {
    return { ok: false, kind: "invalid-data" };
  }

  return {
    ok: true,
    property,
    ownerId: row.owner_id,
    isApproved: row.is_approved,
  };
}
