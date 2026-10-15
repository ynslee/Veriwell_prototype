import {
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
  measuredAt: "2026-10-15T08:00:00Z"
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
