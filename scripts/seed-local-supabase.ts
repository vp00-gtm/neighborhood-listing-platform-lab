import { randomBytes } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { assertValidPropertyCollection } from "@/data/property-validation";
import propertySeed from "../data/seed/properties.json";
import {
  lab6SponsorSeedScenarios,
} from "./lab6-sponsor-seed-data";
import type { Database } from "@/types/database.types";
import type { Property, Sponsor } from "@/types/property-schema.generated";

type DemoUser = {
  email: string;
  displayName: string;
};

const demoUsers: DemoUser[] = [
  {
    email: "lab5-owner@example.invalid",
    displayName: "Riley Example",
  },
  {
    email: "lab5-renter@example.invalid",
    displayName: "Jordan Sample",
  },
];

function assertLocalUrl(value: string): URL {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error("The local seed requires a valid Supabase URL.");
  }

  const allowedHosts = new Set(["127.0.0.1", "localhost", "[::1]"]);
  if (url.protocol !== "http:" || !allowedHosts.has(url.hostname)) {
    throw new Error("The local seed only runs against a loopback HTTP URL.");
  }

  return url;
}

function failAtStep(
  step: string,
  error: { code?: string | undefined },
): never {
  const code = error.code ? ` (${error.code})` : "";
  throw new Error(`Local seed failed while ${step}${code}.`);
}

async function findDemoUserId(
  supabase: ReturnType<typeof createClient<Database>>,
  email: string,
): Promise<string | undefined> {
  const perPage = 1000;

  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      failAtStep("checking local demo users", error);
    }

    const existing = data.users.find(
      (user) => user.email?.toLowerCase() === email,
    );

    if (existing) {
      if (existing.user_metadata.lab5_demo !== true) {
        throw new Error(
          "Local seed refused to reuse an account without the Lab 5 demo marker.",
        );
      }

      return existing.id;
    }

    if (data.users.length < perPage) {
      return undefined;
    }
  }

  throw new Error("Local seed stopped after reaching the user pagination limit.");
}

async function getOrCreateDemoUserId(
  supabase: ReturnType<typeof createClient<Database>>,
  demoUser: DemoUser,
): Promise<string> {
  const existingId = await findDemoUserId(supabase, demoUser.email);
  if (existingId) {
    return existingId;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email: demoUser.email,
    password: `${randomBytes(48).toString("base64url")}xQ9!`,
    email_confirm: true,
    user_metadata: {
      lab5_demo: true,
      display_name: demoUser.displayName,
    },
  });

  if (error) {
    failAtStep("creating a fictional local auth account", error);
  }

  if (!data.user) {
    throw new Error("Local seed did not receive a created auth user.");
  }

  return data.user.id;
}

function toPropertyRow(property: Property, ownerId: string | null) {
  return {
    property_id: property.property_id,
    title: property.title,
    street: property.address.street,
    city: property.address.city,
    state: property.address.state,
    zip_code: property.zip_code,
    latitude: property.latitude ?? null,
    longitude: property.longitude ?? null,
    price: property.price,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    square_feet: property.square_feet,
    amenities: property.amenities,
    image_path: property.image_path,
    image_alt: property.image_alt,
    source_note: property.source_note,
    owner_id: ownerId,
    is_approved: true,
  };
}

async function seedLocalDatabase(): Promise<void> {
  loadEnvConfig(process.cwd());

  if (process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "Remove the NEXT_PUBLIC_ service-role variable before running the local seed.",
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Set the local Supabase URL and server-only service-role key in .env.local.",
    );
  }

  assertLocalUrl(supabaseUrl);
  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const properties = assertValidPropertyCollection(propertySeed);
  const ownerId = await getOrCreateDemoUserId(supabase, demoUsers[0]);
  const renterId = await getOrCreateDemoUserId(supabase, demoUsers[1]);

  const { error: profilesError } = await supabase
    .from("profiles")
    .upsert(
      [
        { id: ownerId, display_name: demoUsers[0].displayName },
        { id: renterId, display_name: demoUsers[1].displayName },
      ],
      { onConflict: "id", ignoreDuplicates: true },
    );
  if (profilesError) {
    failAtStep("seeding fictional profiles", profilesError);
  }

  const sponsorById = new Map<string, Sponsor>();
  const propertySponsorRows: { property_id: string; sponsor_id: string }[] = [];

  for (const property of properties) {
    for (const sponsor of property.local_sponsors) {
      if (sponsorById.has(sponsor.sponsor_id)) {
        const existing = sponsorById.get(sponsor.sponsor_id);
        if (
          existing?.business_name !== sponsor.business_name ||
          existing.website_url !== sponsor.website_url ||
          existing.business_category !== sponsor.business_category
        ) {
          throw new Error(
            `Local seed contains conflicting sponsor data for ${sponsor.sponsor_id}.`,
          );
        }
      }
      sponsorById.set(sponsor.sponsor_id, sponsor);
      propertySponsorRows.push({
        property_id: property.property_id,
        sponsor_id: sponsor.sponsor_id,
      });
    }
  }

  const baseSponsorRows: Database["public"]["Tables"]["sponsors"]["Insert"][] = [
    ...sponsorById.values(),
  ].map((sponsor) => ({
    sponsor_id: sponsor.sponsor_id,
    business_name: sponsor.business_name,
    website_url: sponsor.website_url,
    business_category: sponsor.business_category,
    is_approved: true,
    is_active: true,
    placements: ["home-banner", "property-card"],
    campaign_start_at: new Date(Date.now() - 30 * 86_400_000).toISOString(),
    campaign_end_at: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    approved_zip_codes:
      sponsor.sponsor_id === "clover-key-home-repair"
        ? ["00001", "00003"]
        : sponsor.sponsor_id === "moonbeam-garden-coop"
          ? ["00001", "00002", "00005"]
          : ["00004", "00005"],
    approved_latitude: null,
    approved_longitude: null,
    geographic_radius_miles: 0,
    priority:
      sponsor.sponsor_id === "clover-key-home-repair"
        ? 30
        : sponsor.sponsor_id === "moonbeam-garden-coop"
          ? 20
          : 10,
  }));
  const seededSponsorIds = new Set(
    baseSponsorRows.map((sponsor) => sponsor.sponsor_id),
  );
  const seededPropertyIds = new Set(
    properties.map((property) => property.property_id),
  );
  for (const scenario of lab6SponsorSeedScenarios) {
    if (seededSponsorIds.has(scenario.sponsor_id)) {
      throw new Error(
        `Local seed contains a duplicate sponsor ID: ${scenario.sponsor_id}.`,
      );
    }
    seededSponsorIds.add(scenario.sponsor_id);
  }

  const scenarioSponsorRows: Database["public"]["Tables"]["sponsors"]["Insert"][] =
    lab6SponsorSeedScenarios.map((scenario) => {
      const { property_id, ...sponsor } = scenario;
      if (!seededPropertyIds.has(property_id)) {
        throw new Error(
          `Local seed scenario references an unknown property: ${property_id}.`,
        );
      }
      return sponsor;
    });
  const sponsorRows = [...baseSponsorRows, ...scenarioSponsorRows];
  const scenarioLinks: { property_id: string; sponsor_id: string }[] =
    lab6SponsorSeedScenarios.map(({ property_id, sponsor_id }) => ({
      property_id,
      sponsor_id,
    }));
  propertySponsorRows.push(...scenarioLinks);

  const { error: sponsorsError } = await supabase
    .from("sponsors")
    .upsert(sponsorRows, { onConflict: "sponsor_id" });
  if (sponsorsError) {
    failAtStep("seeding fictional sponsors", sponsorsError);
  }

  const propertyRows = properties.map((property, index) =>
    toPropertyRow(property, index === 0 ? ownerId : null),
  );
  const { error: propertiesError } = await supabase
    .from("properties")
    .upsert(propertyRows, {
      onConflict: "property_id",
      ignoreDuplicates: true,
    });
  if (propertiesError) {
    failAtStep("seeding fictional properties", propertiesError);
  }

  const { error: associationsError } = await supabase
    .from("property_sponsors")
    .upsert(propertySponsorRows, {
      onConflict: "property_id,sponsor_id",
      ignoreDuplicates: true,
    });
  if (associationsError) {
    failAtStep("seeding property-sponsor links", associationsError);
  }

  const draft: Database["public"]["Tables"]["properties"]["Insert"] = {
    property_id: "lab5-demo-draft",
    title: "Sample Owner Draft",
    street: "1 Fictional Example Plaza",
    city: "Maplehaven",
    state: "ZZ",
    zip_code: "99999",
    price: 1425,
    bedrooms: 1,
    bathrooms: 1,
    square_feet: 640,
    amenities: ["bike-storage"],
    image_path: "/images/cedar-studio.svg",
    image_alt: "Original illustration for a fictional draft listing.",
    source_note: "Fictional Lab 5 local database demonstration record.",
    owner_id: ownerId,
    is_approved: false,
  };
  const { error: draftError } = await supabase
    .from("properties")
    .upsert(draft, {
      onConflict: "property_id",
      ignoreDuplicates: true,
    });
  if (draftError) {
    failAtStep("seeding the fictional owner draft", draftError);
  }

  const { error: inquiriesError } = await supabase
    .from("inquiries")
    .upsert(
      [
        {
          inquiry_id: "00000000-0000-4000-8000-000000000501",
          property_id: properties[0].property_id,
          profile_id: renterId,
          message:
            "Could I schedule a tour? This is a fictional local test inquiry.",
        },
        {
          inquiry_id: "00000000-0000-4000-8000-000000000502",
          property_id: properties[1].property_id,
          profile_id: renterId,
          message:
            "Is bicycle storage available? This is a fictional local test inquiry.",
        },
      ],
      { onConflict: "inquiry_id", ignoreDuplicates: true },
    );
  if (inquiriesError) {
    failAtStep("seeding fictional inquiries", inquiriesError);
  }

  console.log("Local fictional Lab 5 and Lab 6 demo data is ready.");
}

seedLocalDatabase().catch((error: unknown) => {
  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error("Local seed failed with an unexpected error.");
  }

  process.exitCode = 1;
});
