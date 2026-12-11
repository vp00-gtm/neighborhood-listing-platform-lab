import assert from "node:assert/strict";
import { test } from "node:test";
import propertySeed from "../data/seed/properties.json";
import { readPropertiesResponse } from "../src/data/property-response";

test("accepts an empty listings response for the UI empty state", () => {
  assert.deepEqual(readPropertiesResponse({ properties: [] }), []);
});

test("accepts valid property listings from the API contract", () => {
  const property = propertySeed.properties[0];

  assert.deepEqual(readPropertiesResponse({ properties: [property] }), [
    property,
  ]);
});

test("rejects malformed response envelopes and property records", () => {
  assert.throws(() => readPropertiesResponse({}));
  assert.throws(() => readPropertiesResponse({ properties: [null] }));
});
