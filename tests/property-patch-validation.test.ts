import assert from "node:assert/strict";
import { test } from "node:test";
import propertySeed from "../data/seed/properties.json";
import { assertValidPropertyCollection } from "../src/data/property-validation";
import { validatePropertyPatch } from "../src/data/property-patch-validation";

const current = assertValidPropertyCollection(propertySeed)[0];

test("validates partial listing edits against the complete property schema", () => {
  const result = validatePropertyPatch(current, {
    address: { city: "Cedarbrook Heights" },
    price: 1300,
  });

  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  assert.equal(result.property.address.street, current.address.street);
  assert.equal(result.property.address.state, current.address.state);
  assert.equal(result.property.price, 1300);
  assert.deepEqual(result.fields, ["address", "price"]);
});

test("rejects attempts to include owner or approval fields", () => {
  const ownerChange = validatePropertyPatch(current, { owner_id: "other-user" });
  const approvalChange = validatePropertyPatch(current, { is_approved: true });

  assert.equal(ownerChange.ok, false);
  assert.equal(approvalChange.ok, false);
});

test("rejects invalid listing values and unknown nested address fields", () => {
  const invalidPrice = validatePropertyPatch(current, { price: -1 });
  const unknownAddress = validatePropertyPatch(current, {
    address: { city: "Cedarbrook Heights", country: "ZZ" },
  });

  assert.equal(invalidPrice.ok, false);
  assert.equal(unknownAddress.ok, false);
});
