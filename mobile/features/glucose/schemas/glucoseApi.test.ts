import {
  glucoseEntryCreateRequestSchema,
  glucoseEntryResponseSchema
} from "./glucoseApi";

const validRequest = {
  value: 5.55,
  unit: "mmol/L",
  measured_at: "2026-10-16T08:30:00+03:00",
  context: "after_meal",
  note: "Poor sleep last night",
  source: "manual",
  tag_ids: ["8a7e4c21-80ae-47dd-bd9a-1a45b90a3140"]
};

const validResponse = {
  id: "c124bca0-59fd-4685-8a78-99fd8dd3f100",
  value: 112.125,
  unit: "mg/dL",
  measured_at: "2026-10-16T05:30:00Z",
  context: "after_meal",
  note: null,
  source: "device",
  tag_ids: [],
  created_at: "2026-10-16T05:35:00Z",
  updated_at: "2026-10-16T05:35:00Z"
};

describe("glucose API schemas", () => {
  it("accepts a request in either supported unit with an offset timestamp", () => {
    expect(glucoseEntryCreateRequestSchema.parse(validRequest)).toEqual(validRequest);
    expect(glucoseEntryCreateRequestSchema.parse({
      ...validRequest,
      value: 112.25,
      unit: "mg/dL",
      measured_at: "2026-10-16T05:30:00Z",
      tag_ids: []
    })).toMatchObject({ value: 112.25, unit: "mg/dL" });
  });

  it.each([
    [{ ...validRequest, value: 5.555 }],
    [{ ...validRequest, value: 0 }],
    [{ ...validRequest, value: 10000 }],
    [{ ...validRequest, value: 555.56 }],
    [{ ...validRequest, measured_at: "2026-10-16T08:30:00" }],
    [{ ...validRequest, context: "random" }],
    [{ ...validRequest, unit: "mgdl" }],
    [{ ...validRequest, tag_ids: ["not-a-uuid"] }],
    [{ ...validRequest, trend: "about_same" }]
  ])("rejects invalid API request payloads", (payload) => {
    expect(glucoseEntryCreateRequestSchema.safeParse(payload).success).toBe(false);
  });

  it("preserves canonical response precision and strips unrelated fields", () => {
    const result = glucoseEntryResponseSchema.parse({ ...validResponse, server_extra: true });

    expect(result.value).toBe(112.125);
    expect(result.unit).toBe("mg/dL");
    expect("server_extra" in result).toBe(false);
  });

  it.each([
    [{ ...validResponse, value: 0 }],
    [{ ...validResponse, unit: "mmol/L" }],
    [{ ...validResponse, context: "random" }],
    [{ ...validResponse, measured_at: "2026-10-16T08:30:00+03:00" }],
    [{ ...validResponse, tag_ids: ["not-a-uuid"] }],
    [Object.fromEntries(Object.entries(validResponse).filter(([key]) => key !== "updated_at"))]
  ])("rejects invalid API response payloads", (payload) => {
    expect(glucoseEntryResponseSchema.safeParse(payload).success).toBe(false);
  });
});
