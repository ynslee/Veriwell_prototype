import {
  createGlucoseMeasurement,
  editGlucoseMeasurement,
  parseGlucoseValue,
  glucoseContextOptions,
  getEditingGlucoseContext,
  glucoseTrendOptions,
  normalizeGlucoseTags,
  validateGlucoseMeasurement,
  convertGlucose,
  formatGlucose,
  formatGlucoseTarget,
  formatMeasurementValue,
  getGlucoseStatus,
  getGlucoseTarget,
  getReadingsInRange,
  isGlucoseUnit,
  parseGlucoseTargetInput
} from "./glucose";
import type { GlucoseMeasurement, GlucoseTarget } from "../types";

const target: GlucoseTarget = { low: 70, high: 180, unit: "mg/dL" };

const reading = (
  value: number,
  unit: GlucoseMeasurement["unit"] = "mg/dL"
): GlucoseMeasurement => ({
  id: `reading-${value}`,
  value,
  unit,
  context: "fasting",
  measuredAt: "2026-10-15T08:00:00Z",
  source: "manual",
  createdAt: "2026-10-15T08:00:00Z",
  updatedAt: "2026-10-15T08:00:00Z"
});

describe("glucose service", () => {
  it("converts both ways and preserves precision until display", () => {
    expect(convertGlucose(90, "mg/dL", "mmol/L")).toBe(5);
    expect(convertGlucose(5, "mmol/L", "mg/dL")).toBe(90);
    expect(convertGlucose(112, "mg/dL", "mg/dL")).toBe(112);
    expect(Math.abs(convertGlucose(convertGlucose(112, "mg/dL", "mmol/L"), "mmol/L", "mg/dL") - 112)).toBeLessThan(1e-9);
    expect(formatGlucose(112.6, "mg/dL")).toBe("113");
    expect(formatGlucose(6.234, "mmol/L")).toBe("6.2");
  });

  it("formats mixed-unit records without changing source data", () => {
    const original = reading(90, "mg/dL");
    expect(formatMeasurementValue(original, "mmol/L")).toBe("5.0");
    expect(formatMeasurementValue(reading(5, "mmol/L"), "mg/dL")).toBe("90");
    expect(original.value).toBe(90);
    expect(original.unit).toBe("mg/dL");
  });

  it("uses inclusive target boundaries in both units", () => {
    expect(formatGlucoseTarget("mg/dL", target)).toBe("70 - 180 mg/dL");
    expect(formatGlucoseTarget("mmol/L", target)).toBe("3.9 - 10.0 mmol/L");
    for (const unit of ["mg/dL", "mmol/L"] as const) {
      const { low, high } = getGlucoseTarget(unit, target);
      expect(getGlucoseStatus(reading(low, unit), target)).toBe("In range");
      expect(getGlucoseStatus(reading(high, unit), target)).toBe("In range");
      expect(getGlucoseStatus(reading(low - 0.1, unit), target)).toBe("Below range");
      expect(getGlucoseStatus(reading(high + 0.1, unit), target)).toBe("Above range");
    }
    expect(getGlucoseStatus(reading(69.9), target)).toBe("Below range");
  });

  it("calculates the range summary across mixed units and empty data", () => {
    expect(getReadingsInRange([], target)).toBeNull();
    expect(getReadingsInRange([reading(70), reading(200), reading(5, "mmol/L")], target)).toBe(2 / 3);
    expect(getReadingsInRange([reading(50)], target)).toBe(0);
  });

  it("recognizes only supported glucose units", () => {
    expect(isGlucoseUnit("mmol/L")).toBe(true);
    expect(isGlucoseUnit("mg/dL")).toBe(true);
    for (const value of [null, undefined, "bad", "", 5, {}]) {
      expect(isGlucoseUnit(value)).toBe(false);
    }
  });

  it("parses custom targets and preserves exact unchanged boundaries", () => {
    expect(parseGlucoseTargetInput("3.9", "10.0", "mmol/L", target)).toEqual(target);
    expect(parseGlucoseTargetInput("5,0", "7.0", "mmol/L", target)).toEqual({ low: 90, high: 126, unit: "mg/dL" });
    expect(getGlucoseStatus(reading(140), { low: 90, high: 126, unit: "mg/dL" })).toBe("Above range");
    for (const [low, high] of [["", "10"], ["0", "10"], ["5", "5"], ["10", "5"], ["NaN", "10"], ["1e2", "200"]]) {
      expect(parseGlucoseTargetInput(low, high, "mmol/L", target)).toBeNull();
    }
  });
});

describe("glucose record validation and metadata", () => {
  const now = new Date("2026-10-16T12:00:00Z");

  it("accepts plain decimals in either separator and rejects malformed values", () => {
    expect(parseGlucoseValue(" 6,4 ")).toBe(6.4);
    expect(parseGlucoseValue(".5")).toBe(0.5);
    for (const input of ["", " ", "0", "-1", "NaN", "Infinity", "1e2", "0x10", "6,4.2", "1 000"]) {
      expect(parseGlucoseValue(input)).toBeNull();
    }
  });

  it("offers the six requested contexts and maps the remaining legacy aliases", () => {
    expect(glucoseContextOptions).toEqual([
      "fasting", "before_meal", "after_meal", "bedtime", "exercise", "other"
    ]);
    expect(() => validateGlucoseMeasurement({ ...reading(90), context: "unknown" as never }, now)).toThrow("context");
    expect(getEditingGlucoseContext("before_meal")).toBe("before_meal");
    expect(getEditingGlucoseContext("after_meal")).toBe("after_meal");
    expect(getEditingGlucoseContext("before_sleep")).toBe("bedtime");
    expect(getEditingGlucoseContext("random")).toBe("other");
    expect(() => validateGlucoseMeasurement({ ...reading(90), context: "after_meal" }, now)).not.toThrow();
  });

  it("rejects invalid and future readings but accepts readings outside targets", () => {
    for (const value of [0, -1, NaN, Infinity, Number.MAX_VALUE]) {
      expect(() => validateGlucoseMeasurement(reading(value, "mmol/L"), now)).toThrow();
    }
    expect(() => validateGlucoseMeasurement({ ...reading(90), measuredAt: "invalid" }, now)).toThrow();
    expect(() => validateGlucoseMeasurement({ ...reading(90), measuredAt: "2026-02-30T10:00:00Z" }, now)).toThrow();
    expect(() => validateGlucoseMeasurement(reading(Number.MIN_VALUE), now)).toThrow();
    expect(() => validateGlucoseMeasurement({ ...reading(90), measuredAt: "2026-10-16T12:00:01Z" }, now)).toThrow("future");
    expect(() => validateGlucoseMeasurement({ ...reading(90), source: "unknown" as never }, now)).toThrow("source");
    expect(() => validateGlucoseMeasurement({ ...reading(90), unit: "unknown" as never }, now)).toThrow("unit");
    expect(() => validateGlucoseMeasurement(reading(40, "mmol/L"), now)).not.toThrow();
    expect(() => validateGlucoseMeasurement(reading(0.5, "mmol/L"), now)).not.toThrow();
  });

  it("stamps creation and edits independently of measured time and preserves provenance", () => {
    const original = createGlucoseMeasurement({ ...reading(90), source: "device", note: "  Before walk  " }, "new", now);
    expect(original).toMatchObject({ id: "new", note: "Before walk", createdAt: now.toISOString(), updatedAt: now.toISOString() });
    const later = new Date("2026-10-16T13:00:00Z");
    const edited = editGlucoseMeasurement(original, { value: 100, note: "   ", source: "manual", id: "changed", createdAt: "changed" } as never, later);
    expect(edited).toMatchObject({ id: "new", source: "device", value: 100, createdAt: original.createdAt, updatedAt: later.toISOString(), measuredAt: original.measuredAt });
    expect(edited.note).toBeUndefined();
    expect(original.note).toBe("Before walk");
    expect(() => editGlucoseMeasurement(original, { value: -1 }, later)).toThrow();
  });
});

describe("user-selected trend and circumstance tags", () => {
  const now = new Date("2026-10-16T12:00:00Z");
  it("stores each trend without consulting any other measurement", () => {
    for (const trend of glucoseTrendOptions) {
      const original = createGlucoseMeasurement({ ...reading(90), trend, tags: [" Sick ", "sick", " ", "Work stress"] }, "new", now);
      expect(original.trend).toBe(trend);
      expect(original.tags).toEqual(["Sick", "Work stress"]);
      const edited = editGlucoseMeasurement(original, { trend: undefined, tags: [] }, now);
      expect(edited.trend).toBeUndefined();
      expect(edited.tags).toEqual([]);
    }
    expect(normalizeGlucoseTags(["Insulin", " insulin ", "Personal tag"])).toEqual(["Insulin", "Personal tag"]);
  });
  it("rejects unknown trends and non-text tags", () => {
    expect(() => validateGlucoseMeasurement({ ...reading(90), trend: "automatic" as never }, now)).toThrow("trend");
    expect(() => validateGlucoseMeasurement({ ...reading(90), tags: [1] as never }, now)).toThrow("Tags");
  });
});
