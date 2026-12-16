import { isIP } from "node:net";
import {
  selectSponsor,
  type SponsorCandidate,
  type SponsorSelectionContext,
} from "@/lib/sponsor-selection";

export type RedirectSponsor = SponsorCandidate & {
  website_url: string;
};

export type RedirectValidationResult =
  | { ok: true; destination: string }
  | { ok: false; reason: "not-found" | "not-eligible" | "unsafe-url" };

function isUnsafeHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  return (
    normalized.startsWith("[") ||
    isIP(normalized) !== 0 ||
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal") ||
    normalized.endsWith(".test") ||
    normalized.endsWith(".invalid")
  );
}

export function validateSponsorRedirect(
  sponsor: RedirectSponsor | null,
  context: SponsorSelectionContext,
  isSelectedForPlacement: boolean,
  now: Date = new Date(),
): RedirectValidationResult {
  if (!sponsor) return { ok: false, reason: "not-found" };
  if (
    !isSelectedForPlacement ||
    selectSponsor(context, [sponsor], now).sponsor === null
  ) {
    return { ok: false, reason: "not-eligible" };
  }

  let destination: URL;
  try {
    destination = new URL(sponsor.website_url);
  } catch {
    return { ok: false, reason: "unsafe-url" };
  }

  if (
    destination.protocol !== "https:" ||
    destination.username !== "" ||
    destination.password !== "" ||
    isUnsafeHostname(destination.hostname)
  ) {
    return { ok: false, reason: "unsafe-url" };
  }

  return { ok: true, destination: destination.toString() };
}
