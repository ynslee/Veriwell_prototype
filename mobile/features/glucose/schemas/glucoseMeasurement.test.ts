import { createGlucoseMeasurementSchema } from "./glucoseMeasurement";
import type { NewGlucoseMeasurement } from "../types";

const now = new Date("2026-10-16T12:00:00Z");
const schema = createGlucoseMeasurementSchema(now);
const measurement: NewGlucoseMeasurement = {
  value: 6.234, unit: "mmol/L", context: "fasting", source: "manual",
  measuredAt: "2026-10-16T10:00:00Z"
};

describe("prepared glucose measurement schema", () => {
  it.each([0, -1, NaN, Infinity, Number.MAX_VALUE])("rejects invalid or overflowing value %s", (value) => {
    const result = schema.safeParse({ ...measurement, value });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe("Enter a finite glucose value greater than zero.");
  });

  it("rejects underflow when converting mg/dL", () => {
    expect(schema.safeParse({ ...measurement, unit: "mg/dL", value: Number.MIN_VALUE }).success).toBe(false);
  });

  it.each([
    ["unit", "unknown", "Choose a supported glucose unit."],
    ["context", "unknown", "Choose a glucose context."],
    ["trend", "unknown", "Choose a valid trend."],
    ["trendSource", "unknown", "Choose a valid trend source."],
    ["source", "unknown", "Choose a valid measurement source."],
    ["tags", "Walk", "Tags must contain text labels."],
    ["tags", [42], "Tags must contain text labels."],
    ["note", 42, "Enter a text note."],
    ["measuredAt", "invalid", "Enter a valid UTC measurement timestamp."],
    ["measuredAt", "2026-02-30T10:00:00Z", "Enter a valid UTC measurement timestamp."],
    ["measuredAt", "2026-10-16T10:00:00+00:00", "Enter a valid UTC measurement timestamp."],
    ["measuredAt", "2026-10-16T12:00:01Z", "Measurement time cannot be in the future."]
  ])("preserves the error for invalid %s (%s)", (field, value, message) => {
    const result = schema.safeParse({ ...measurement, [field as string]: value });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe(message);
  });

  it.each(["random", "before_sleep", "fasting"])("accepts context %s and preserves stored precision", (context) => {
    const result = schema.safeParse({ ...measurement, context, measuredAt: now.toISOString(), tags: ["Before walk"], note: "Existing note", trend: "about_same", trendSource: "user" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.value).toBe(6.234);
  });

  it("accepts device records and imposes no form precision or target-range limits", () => {
    expect(schema.safeParse({ ...measurement, source: "device", unit: "mg/dL", value: 115.234 }).success).toBe(true);
    expect(schema.safeParse({ ...measurement, value: 40 }).success).toBe(true);
  });
});
