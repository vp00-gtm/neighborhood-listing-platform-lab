import type { SponsorBannerProps } from "@/types";
import { FALLBACK_HOUSE_MESSAGE } from "@/lib/sponsor-selection";
import { useEffect } from "react";

export default function SponsorBanner({
  sponsor,
  propertyId,
}: SponsorBannerProps) {
  useEffect(() => {
    if (!sponsor) return;
    const controller = new AbortController();
    void fetch("/api/sponsor-impressions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sponsor_id: sponsor.sponsor_id,
        property_id: propertyId,
        placement: "home-banner",
      }),
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) {
          console.error("Sponsor impression could not be recorded.");
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        console.error("Sponsor impression could not be recorded.");
      });
    return () => controller.abort();
  }, [sponsor, propertyId]);

  if (!sponsor) {
    return (
      <aside
        aria-label="Neighborhood resource"
        className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <p className="text-zinc-700 dark:text-zinc-200">
          {FALLBACK_HOUSE_MESSAGE}
        </p>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Neighborhood sponsor"
      className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <p className="text-sm font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-300">
        Sponsored
      </p>
      <h2 className="mt-2 text-xl font-semibold tracking-tight">
        {sponsor.business_name}
      </h2>
      <a
        href={`/api/sponsor-click/${encodeURIComponent(sponsor.sponsor_id)}?placement=home-banner&propertyId=${encodeURIComponent(propertyId)}`}
        rel="noopener noreferrer"
        className="mt-3 inline-block font-semibold text-emerald-800 underline underline-offset-4 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 dark:text-emerald-300 dark:hover:text-emerald-200 dark:focus-visible:outline-emerald-300"
      >
        Visit {sponsor.business_name}&apos;s website.
      </a>
    </aside>
  );
}
