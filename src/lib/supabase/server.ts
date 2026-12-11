import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database.types";

export async function createSupabaseServerClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !publishableKey) {
    return { ok: false as const };
  }

  const cookieStore = await cookies();
  const responseHeaders = new Headers();
  const supabase = createServerClient<Database>(supabaseUrl, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
        });
        Object.entries(headers).forEach(([name, value]) => {
          responseHeaders.set(name, value);
        });
      },
    },
  });

  return { ok: true as const, supabase, responseHeaders };
}

export function jsonResponse(
  body: unknown,
  status: number,
  responseHeaders: Headers,
): Response {
  const headers = new Headers(responseHeaders);
  headers.set("Cache-Control", "private, no-store");

  return Response.json(body, { status, headers });
}
