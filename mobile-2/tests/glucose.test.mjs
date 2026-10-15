import assert from "node:assert/strict";
import { test } from "node:test";
import {
  convertGlucose, formatGlucose, formatGlucoseTarget, formatMeasurementValue,
  getGlucoseStatus, getGlucoseTarget, getReadingsInRange, isGlucoseUnit, parseGlucoseTargetInput
} from "../features/glucose/services/glucose.ts";

const target = { low: 70, high: 180, unit: "mg/dL" };

const reading = (value, unit) => ({
  id: "test", value, unit, context: "fasting", measuredAt: "2026-10-15T08:00:00Z"
});

test("converts both ways and preserves precision until display", () => {
  assert.equal(convertGlucose(90, "mg/dL", "mmol/L"), 5);
  assert.equal(convertGlucose(5, "mmol/L", "mg/dL"), 90);
  assert.equal(convertGlucose(112, "mg/dL", "mg/dL"), 112);
  assert.ok(Math.abs(convertGlucose(convertGlucose(112, "mg/dL", "mmol/L"), "mmol/L", "mg/dL") - 112) < 1e-9);
  assert.equal(formatGlucose(112.6, "mg/dL"), "113");
  assert.equal(formatGlucose(6.234, "mmol/L"), "6.2");
});

test("mixed-unit records display consistently without changing source data", () => {
  const original = reading(90, "mg/dL");
  assert.equal(formatMeasurementValue(original, "mmol/L"), "5.0");
  assert.equal(formatMeasurementValue(reading(5, "mmol/L"), "mg/dL"), "90");
  assert.equal(original.value, 90);
  assert.equal(original.unit, "mg/dL");
});

test("target labels and status share the same inclusive boundaries in both units", () => {
  assert.equal(formatGlucoseTarget("mg/dL", target), "70 - 180 mg/dL");
  assert.equal(formatGlucoseTarget("mmol/L", target), "3.9 - 10.0 mmol/L");
  for (const unit of ["mg/dL", "mmol/L"]) {
    const { low, high } = getGlucoseTarget(unit, target);
    assert.equal(getGlucoseStatus(reading(low, unit), target), "In range");
    assert.equal(getGlucoseStatus(reading(high, unit), target), "In range");
    assert.equal(getGlucoseStatus(reading(low - 0.1, unit), target), "Below range");
    assert.equal(getGlucoseStatus(reading(high + 0.1, unit), target), "Above range");
  }
  // Classify the unrounded value: 69.9 displays as 70 but remains below range.
  assert.equal(getGlucoseStatus(reading(69.9, "mg/dL"), target), "Below range");
});

test("range summary counts readings across units and handles empty data", () => {
  assert.equal(getReadingsInRange([], target), null);
  assert.equal(getReadingsInRange([reading(5, "mmol/L"), reading(200, "mg/dL")], target), 0.5);
  assert.equal(getReadingsInRange([reading(50, "mg/dL")], target), 0);
});

test("only supported units can be restored from storage", () => {
  assert.equal(isGlucoseUnit("mmol/L"), true);
  assert.equal(isGlucoseUnit("mg/dL"), true);
  for (const value of [null, undefined, "bad", "", 5, {}]) assert.equal(isGlucoseUnit(value), false);
});

test("custom target changes classification and summary across units", () => {
  const custom = { low: 90, high: 126, unit: "mg/dL" };
  assert.equal(getGlucoseStatus(reading(140, "mg/dL"), custom), "Above range");
  assert.equal(getGlucoseStatus(reading(5, "mmol/L"), custom), "In range");
  assert.equal(formatGlucoseTarget("mmol/L", custom), "5.0 - 7.0 mmol/L");
  assert.equal(getReadingsInRange([reading(140, "mg/dL"), reading(5, "mmol/L")], custom), 0.5);
});

test("target editor preserves exact boundaries when rounded fields are unchanged", () => {
  assert.deepEqual(parseGlucoseTargetInput("3.9", "10.0", "mmol/L", target), target);
  assert.deepEqual(parseGlucoseTargetInput("5,0", "7.0", "mmol/L", target), { low: 90, high: 126, unit: "mg/dL" });
  for (const [low, high] of [["", "10"], ["0", "10"], ["5", "5"], ["10", "5"], ["NaN", "10"], ["1e2", "200"]]) {
    assert.equal(parseGlucoseTargetInput(low, high, "mmol/L", target), null);
  }
});
