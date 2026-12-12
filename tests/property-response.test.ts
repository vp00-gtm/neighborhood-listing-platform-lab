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

test("rejects missing or out-of-range property coordinates", () => {
  const property = propertySeed.properties[0];

  assert.throws(() =>
    readPropertiesResponse({
      properties: [{ ...property, longitude: undefined }],
    }),
  );
  assert.throws(() =>
    readPropertiesResponse({
      properties: [{ ...property, latitude: 91 }],
    }),
  );
});

test("rejects malformed sponsor eligibility fields in an API response", () => {
  const property = propertySeed.properties[0];
  const sponsor = property.local_sponsors[0];

  assert.throws(() =>
    readPropertiesResponse({
      properties: [
        {
          ...property,
          local_sponsors: [{ ...sponsor, placements: ["personalized"] }],
        },
      ],
    }),
  );
  assert.throws(() =>
    readPropertiesResponse({
      properties: [
        {
          ...property,
          local_sponsors: [
            {
              ...sponsor,
              approved_zip_codes: ["1234"],
            },
          ],
        },
      ],
    }),
  );
  assert.throws(() =>
    readPropertiesResponse({
      properties: [
        {
          ...property,
          local_sponsors: [
            {
              ...sponsor,
              approved_latitude: 40,
              approved_longitude: null,
            },
          ],
        },
      ],
    }),
  );
});
