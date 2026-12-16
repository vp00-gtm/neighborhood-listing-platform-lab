import { loadSponsorPlacementAccess } from "@/lib/sponsor-access";
import { validateSponsorRedirect } from "@/lib/sponsor-redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SponsorPlacement } from "@/lib/sponsor-selection";

type RouteContext = {
  params: Promise<{ sponsorId: string }>;
};

const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isSponsorPlacement(value: string | null): value is SponsorPlacement {
  return value === "home-banner" || value === "property-card";
}

export async function GET(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { sponsorId } = await context.params;
  const url = new URL(request.url);
  const placementValue = url.searchParams.get("placement");
  const propertyId = url.searchParams.get("propertyId");

  if (
    !idPattern.test(sponsorId) ||
    !propertyId ||
    !idPattern.test(propertyId) ||
    !isSponsorPlacement(placementValue)
  ) {
    return new Response("A valid sponsor, property, and placement are required.", {
      status: 400,
    });
  }

  const client = await createSupabaseServerClient();
  if (!client.ok) {
    return new Response("Sponsor redirects are temporarily unavailable.", {
      status: 503,
    });
  }

  const access = await loadSponsorPlacementAccess(
    client.supabase,
    propertyId,
    sponsorId,
    placementValue,
  );
  if (!access.ok) {
    if (access.kind === "database") {
      console.error("GET /api/sponsor-click failed:", access.code);
      return new Response("Sponsor redirect could not be loaded.", {
        status: 500,
      });
    }

    return new Response("Sponsor or property not found.", { status: 404 });
  }

  const validation = validateSponsorRedirect(
    access.sponsor,
    {
      placement: placementValue,
      zipCode: access.zipCode,
      latitude: access.latitude,
      longitude: access.longitude,
    },
    access.selectedForPlacement,
  );

  if (!validation.ok) {
    const status =
      validation.reason === "not-found"
        ? 404
        : validation.reason === "not-eligible"
          ? 403
          : 400;
    return new Response("Sponsor redirect rejected.", { status });
  }

  return Response.redirect(validation.destination, 307);
}
