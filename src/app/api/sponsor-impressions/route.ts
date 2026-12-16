import {
  createSponsorImpression,
  isValidSponsorImpressionRequest,
} from "@/lib/sponsor-impressions";
import { loadSponsorPlacementAccess } from "@/lib/sponsor-access";
import { validateSponsorRedirect } from "@/lib/sponsor-redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request): Promise<Response> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return new Response("Invalid impression payload.", { status: 400 });
  }

  if (!isValidSponsorImpressionRequest(payload)) {
    return new Response("Invalid impression payload.", { status: 400 });
  }

  const client = await createSupabaseServerClient();
  if (!client.ok) {
    return new Response("Sponsor impressions are temporarily unavailable.", {
      status: 503,
    });
  }

  const access = await loadSponsorPlacementAccess(
    client.supabase,
    payload.property_id,
    payload.sponsor_id,
    payload.placement,
  );
  if (!access.ok) {
    if (access.kind === "database") {
      console.error("POST /api/sponsor-impressions failed:", access.code);
      return new Response("Sponsor impression could not be verified.", {
        status: 500,
      });
    }

    return new Response("Sponsor or property not found.", { status: 404 });
  }

  const validation = validateSponsorRedirect(
    access.sponsor,
    {
      placement: payload.placement,
      zipCode: access.zipCode,
      latitude: access.latitude,
      longitude: access.longitude,
    },
    access.selectedForPlacement,
  );
  if (!validation.ok) {
    return new Response("Sponsor impression rejected.", {
      status: validation.reason === "unsafe-url" ? 400 : 403,
    });
  }

  const impression = createSponsorImpression(payload);
  console.log("Sponsor impression", impression);

  return new Response(null, { status: 204 });
}
