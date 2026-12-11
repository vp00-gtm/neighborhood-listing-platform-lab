import type {
  Property,
  Sponsor,
} from "@/types/property-schema.generated";

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type PropertyRow = {
  property_id: string;
  title: string;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  price: number;
  bedrooms: number;
  bathrooms: number;
  square_feet: number;
  amenities: Property["amenities"];
  image_path: string;
  image_alt: string;
  source_note: string;
  owner_id: string | null;
  is_approved: boolean;
  created_at: string;
  updated_at: string;
};

type PropertyInsert = Omit<
  PropertyRow,
  "created_at" | "updated_at" | "is_approved" | "owner_id"
> &
  Partial<
    Pick<
      PropertyRow,
      "created_at" | "updated_at" | "is_approved" | "owner_id"
    >
  >;

type PropertyUpdate = Partial<
  Omit<
    PropertyRow,
    "property_id" | "created_at" | "updated_at" | "is_approved" | "owner_id"
  >
>;

type SponsorRow = {
  sponsor_id: string;
  business_name: string;
  website_url: string;
  business_category: Sponsor["business_category"];
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type SponsorInsert = Omit<
  SponsorRow,
  "created_at" | "updated_at" | "is_active"
> &
  Partial<Pick<SponsorRow, "created_at" | "updated_at" | "is_active">>;

type SponsorUpdate = Partial<
  Omit<SponsorRow, "sponsor_id" | "created_at" | "updated_at">
>;

type PropertySponsorRow = {
  property_id: string;
  sponsor_id: string;
};

type ProfileRow = {
  id: string;
  display_name: string | null;
  created_at: string;
  updated_at: string;
};

type InquiryRow = {
  inquiry_id: string;
  property_id: string;
  profile_id: string;
  message: string;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      properties: Table<PropertyRow, PropertyInsert, PropertyUpdate>;
      sponsors: Table<SponsorRow, SponsorInsert, SponsorUpdate>;
      property_sponsors: Table<
        PropertySponsorRow,
        PropertySponsorRow,
        Partial<PropertySponsorRow>
      >;
      profiles: Table<
        ProfileRow,
        Pick<ProfileRow, "id"> & Partial<Pick<ProfileRow, "display_name">>,
        Partial<Pick<ProfileRow, "display_name">>
      >;
      inquiries: Table<
        InquiryRow,
        Pick<InquiryRow, "property_id" | "profile_id" | "message"> &
          Partial<Pick<InquiryRow, "inquiry_id" | "created_at">>,
        Partial<Pick<InquiryRow, "message">>
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
