import {
  getPropertyRecordErrors,
  isPropertyRecord,
} from "@/data/property-validation";
import type { Property } from "@/types/property-schema.generated";

const editableFields = new Set([
  "title",
  "address",
  "price",
  "bedrooms",
  "bathrooms",
  "square_feet",
  "amenities",
  "zip_code",
  "image_path",
  "image_alt",
  "source_note",
]);
const addressFields = new Set(["street", "city", "state"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export type PropertyPatchValidation =
  | {
      ok: true;
      property: Property;
      fields: string[];
    }
  | {
      ok: false;
      errors: string[];
    };

export function validatePropertyPatch(
  current: Property,
  payload: unknown,
): PropertyPatchValidation {
  if (
    !isRecord(payload) ||
    Object.keys(payload).length === 0 ||
    Object.keys(payload).some((key) => !editableFields.has(key))
  ) {
    return {
      ok: false,
      errors: ["Provide a non-empty patch with editable listing fields only."],
    };
  }

  let address = current.address;
  if ("address" in payload) {
    if (
      !isRecord(payload.address) ||
      Object.keys(payload.address).some((key) => !addressFields.has(key))
    ) {
      return {
        ok: false,
        errors: ["Address must contain only street, city, or state fields."],
      };
    }

    address = { ...current.address, ...payload.address };
  }

  const candidate: unknown = {
    ...current,
    ...payload,
    property_id: current.property_id,
    address,
  };
  const errors = getPropertyRecordErrors(candidate);

  if (errors.length > 0 || !isPropertyRecord(candidate)) {
    return {
      ok: false,
      errors:
        errors.length > 0
          ? errors
          : ["The resulting listing does not match the property data contract."],
    };
  }

  return {
    ok: true,
    property: candidate,
    fields: Object.keys(payload),
  };
}
