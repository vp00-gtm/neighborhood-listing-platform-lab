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

const blockedIpv4Ranges: readonly [number, number][] = [
  [0x00000000, 8],
  [0x0a000000, 8],
  [0x64400000, 10],
  [0x7f000000, 8],
  [0xa9fe0000, 16],
  [0xac100000, 12],
  [0xc0000000, 24],
  [0xc0000200, 24],
  [0xc0586300, 24],
  [0xc0a80000, 16],
  [0xc6120000, 15],
  [0xc6336400, 24],
  [0xcb007100, 24],
  [0xe0000000, 4],
  [0xf0000000, 4],
];

function isBlockedIpv4Address(hostname: string): boolean {
  if (isIP(hostname) !== 4) return false;

  const octets = hostname.split(".").map(Number);
  const address =
    (((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>>
      0);

  return blockedIpv4Ranges.some(([network, prefix]) => {
    const mask = (0xffffffff << (32 - prefix)) >>> 0;
    return (address & mask) >>> 0 === (network & mask) >>> 0;
  });
}

function isUnsafeHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  return (
    normalized.startsWith("[") ||
    isIP(normalized) === 6 ||
    isBlockedIpv4Address(normalized) ||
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
