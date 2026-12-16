"use client";

import { useEffect, useState } from "react";
import PropertyCard from "@/components/PropertyCard";
import SponsorBanner from "@/components/SponsorBanner";
import SearchFilters from "@/components/SearchFilters";
import { readPropertiesResponse } from "@/data/property-response";
import type { Property } from "@/types";
import {
  selectSponsor,
  toSponsorCandidate,
} from "@/lib/sponsor-selection";

export default function PropertyExplorer() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [cityDraft, setCityDraft] = useState("");
  const [rentDraft, setRentDraft] = useState<number | undefined>(undefined);
  const [appliedFilters, setAppliedFilters] = useState<{
    city: string;
    maxRentUsd: number | undefined;
  }>({ city: "", maxRentUsd: undefined });

  useEffect(() => {
    const controller = new AbortController();

    async function loadProperties() {
      setLoading(true);
      setHasError(false);

      try {
        const response = await fetch("/api/properties", {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error("The listings request failed.");
        }

        const responseBody: unknown = await response.json();
        setProperties(readPropertiesResponse(responseBody));
      } catch {
        if (!controller.signal.aborted) {
          setHasError(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadProperties();
    return () => controller.abort();
  }, [retryCount]);

  if (loading) {
    return (
      <p role="status" className="mt-6 text-zinc-600 dark:text-zinc-300">
        Loading approved property listings...
      </p>
    );
  }

  if (hasError) {
    return (
      <div
        role="alert"
        className="mt-6 rounded-xl border border-red-300 bg-white p-5 text-zinc-700 dark:border-red-800 dark:bg-zinc-900 dark:text-zinc-200"
      >
        <p>Listings could not be loaded. Please try again.</p>
        <button
          type="button"
          onClick={() => setRetryCount((count) => count + 1)}
          className="mt-4 min-h-11 rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 dark:bg-emerald-300 dark:text-zinc-950 dark:hover:bg-emerald-200"
        >
          Retry
        </button>
      </div>
    );
  }

  if (properties.length === 0) {
    return (
      <p
        role="status"
        className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
      >
        No approved property listings are available right now.
      </p>
    );
  }

  const contextProperty = properties[0];
  const sponsorSelection = selectSponsor(
    {
      placement: "home-banner",
      zipCode: contextProperty.zip_code,
      latitude: contextProperty.latitude,
      longitude: contextProperty.longitude,
    },
    contextProperty.local_sponsors.map(toSponsorCandidate),
  );
  const featuredSponsor =
    contextProperty.local_sponsors.find(
      (sponsor) => sponsor.sponsor_id === sponsorSelection.sponsor?.sponsor_id,
    ) ?? null;
  const cities = [
    ...new Set(properties.map((property) => property.address.city)),
  ].sort();
  const filteredProperties = properties.filter(
    (property) =>
      (appliedFilters.city === "" ||
        property.address.city === appliedFilters.city) &&
      (appliedFilters.maxRentUsd === undefined ||
        property.price <= appliedFilters.maxRentUsd),
  );

  function applyFilters() {
    setAppliedFilters({ city: cityDraft, maxRentUsd: rentDraft });
  }

  function clearFilters() {
    setCityDraft("");
    setRentDraft(undefined);
    setAppliedFilters({ city: "", maxRentUsd: undefined });
  }

  return (
    <>
      <div className="mb-8 mt-10 max-w-2xl">
        <SponsorBanner
          sponsor={featuredSponsor}
          propertyId={contextProperty.property_id}
        />
      </div>
      <SearchFilters
        cities={cities}
        city={cityDraft}
        maxRentUsd={rentDraft}
        onCityChange={setCityDraft}
        onMaxRentChange={setRentDraft}
        onSubmit={applyFilters}
        onClear={clearFilters}
      />
      {filteredProperties.length > 0 ? (
        <div className="mt-6 grid min-w-0 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredProperties.map((property) => (
            <PropertyCard key={property.property_id} property={property} />
          ))}
        </div>
      ) : (
        <p
          role="status"
          className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
        >
          No properties match those filters. Try changing your selections or
          clear the filters to see all properties.
        </p>
      )}
    </>
  );
}
