import { validatePropertyPatch } from "@/data/property-patch-validation";
import { getListingForOwnerEdit } from "@/lib/listings";
import {
  createSupabaseServerClient,
  jsonResponse,
} from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

type RouteContext = {
  params: Promise<{ propertyId: string }>;
};

const propertyIdPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function PATCH(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { propertyId } = await context.params;
  const client = await createSupabaseServerClient();
  if (!client.ok) {
    return jsonResponse(
      { error: "Listing updates are temporarily unavailable." },
      503,
      new Headers(),
    );
  }

  const { supabase, responseHeaders } = client;

  if (!propertyIdPattern.test(propertyId)) {
    return jsonResponse(
      { error: "A valid property ID is required." },
      400,
      responseHeaders,
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(
      { error: "The request body must be valid JSON." },
      400,
      responseHeaders,
    );
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return jsonResponse(
      { error: "Sign in to edit a listing." },
      401,
      responseHeaders,
    );
  }

  const listingResult = await getListingForOwnerEdit(supabase, propertyId);
  if (!listingResult.ok) {
    const detail =
      listingResult.kind === "database"
        ? `database code ${listingResult.code}`
        : listingResult.kind;
    console.error("PATCH /api/properties failed:", detail);
    return jsonResponse(
      { error: "The listing could not be loaded." },
      500,
      responseHeaders,
    );
  }

  if (
    !listingResult.property ||
    listingResult.ownerId !== authData.user.id ||
    listingResult.isApproved
  ) {
    return jsonResponse(
      { error: "This listing is not available for editing." },
      404,
      responseHeaders,
    );
  }

  const patchResult = validatePropertyPatch(
    listingResult.property,
    payload,
  );
  if (!patchResult.ok) {
    return jsonResponse(
      {
        error: "The listing update is invalid.",
        details: patchResult.errors,
      },
      400,
      responseHeaders,
    );
  }

  const fields = new Set(patchResult.fields);
  const updates: Database["public"]["Tables"]["properties"]["Update"] = {};

  if (fields.has("title")) updates.title = patchResult.property.title;
  if (fields.has("address")) {
    updates.street = patchResult.property.address.street;
    updates.city = patchResult.property.address.city;
    updates.state = patchResult.property.address.state;
  }
  if (fields.has("price")) updates.price = patchResult.property.price;
  if (fields.has("bedrooms")) updates.bedrooms = patchResult.property.bedrooms;
  if (fields.has("bathrooms")) updates.bathrooms = patchResult.property.bathrooms;
  if (fields.has("square_feet")) {
    updates.square_feet = patchResult.property.square_feet;
  }
  if (fields.has("amenities")) updates.amenities = patchResult.property.amenities;
  if (fields.has("zip_code")) updates.zip_code = patchResult.property.zip_code;
  if (fields.has("image_path")) {
    updates.image_path = patchResult.property.image_path;
  }
  if (fields.has("image_alt")) updates.image_alt = patchResult.property.image_alt;
  if (fields.has("source_note")) {
    updates.source_note = patchResult.property.source_note;
  }

  const updateResult = await supabase
    .from("properties")
    .update(updates)
    .eq("property_id", propertyId)
    .select("property_id")
    .maybeSingle();

  if (updateResult.error) {
    if (updateResult.error.code === "42501") {
      return jsonResponse(
        { error: "You are not allowed to edit this listing." },
        403,
        responseHeaders,
      );
    }

    console.error(
      "PATCH /api/properties update failed:",
      updateResult.error.code,
    );
    return jsonResponse(
      { error: "The listing could not be updated." },
      500,
      responseHeaders,
    );
  }

  if (!updateResult.data) {
    return jsonResponse(
      { error: "This listing is not available for editing." },
      404,
      responseHeaders,
    );
  }

  return jsonResponse(
    { property: patchResult.property },
    200,
    responseHeaders,
  );
}
