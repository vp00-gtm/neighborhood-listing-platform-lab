import { getApprovedListings } from "@/lib/listings";
import {
  createSupabaseServerClient,
  jsonResponse,
} from "@/lib/supabase/server";

export async function GET(): Promise<Response> {
  const client = await createSupabaseServerClient();
  if (!client.ok) {
    return jsonResponse(
      { error: "Listings are temporarily unavailable." },
      503,
      new Headers(),
    );
  }

  const { supabase, responseHeaders } = client;
  const result = await getApprovedListings(supabase);

  if (!result.ok) {
    const detail =
      result.kind === "database" ? `database code ${result.code}` : result.kind;
    console.error("GET /api/properties failed:", detail);
    return jsonResponse(
      { error: "Listings are temporarily unavailable." },
      500,
      responseHeaders,
    );
  }

  return jsonResponse({ properties: result.properties }, 200, responseHeaders);
}
