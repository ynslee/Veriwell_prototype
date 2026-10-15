import type { GlucoseContext, GlucoseMeasurement, GlucoseTarget, GlucoseUnit } from "../types";
import { mockGlucoseMeasurements } from "../api/mockGlucose.ts";

export function getInitialGlucoseMeasurements(): GlucoseMeasurement[] {
  return sortMeasurements(mockGlucoseMeasurements);
}

export const glucoseUnits: GlucoseUnit[] = ["mmol/L", "mg/dL"];
export const defaultGlucoseUnit: GlucoseUnit = "mmol/L";

const mgDlPerMmolL = 18;

export function isGlucoseUnit(value: unknown): value is GlucoseUnit {
  return value === "mmol/L" || value === "mg/dL";
}

export function convertGlucose(
  value: number,
  from: GlucoseUnit,
  to: GlucoseUnit
): number {
  if (from === to) return value;
  return to === "mg/dL" ? value * mgDlPerMmolL : value / mgDlPerMmolL;
}

export function formatGlucose(value: number, unit: GlucoseUnit): string {
  return unit === "mg/dL" ? String(Math.round(value)) : value.toFixed(1);
}

export function formatMeasurementValue(
  measurement: GlucoseMeasurement,
  unit: GlucoseUnit
): string {
  return formatGlucose(convertGlucose(measurement.value, measurement.unit, unit), unit);
}

export function getGlucoseTarget(unit: GlucoseUnit, target: GlucoseTarget) {
  return {
    low: convertGlucose(target.low, target.unit, unit),
    high: convertGlucose(target.high, target.unit, unit)
  };
}

export function formatGlucoseTarget(unit: GlucoseUnit, target: GlucoseTarget): string {
  const { low, high } = getGlucoseTarget(unit, target);
  return `${formatGlucose(low, unit)} - ${formatGlucose(high, unit)} ${unit}`;
}

export function getGlucoseStatus(
  measurement: GlucoseMeasurement,
  target: GlucoseTarget
): "Below range" | "In range" | "Above range" {
  const value = convertGlucose(measurement.value, measurement.unit, target.unit);
  // Avoid floating-point noise at converted range boundaries.
  if (value < target.low - 1e-9) return "Below range";
  if (value > target.high + 1e-9) return "Above range";
  return "In range";
}

export function getReadingsInRange(
  measurements: GlucoseMeasurement[],
  target: GlucoseTarget
): number | null {
  if (measurements.length === 0) return null;
  const inRange = measurements.filter(
    (measurement) => getGlucoseStatus(measurement, target) === "In range"
  ).length;
  return inRange / measurements.length;
}

export const glucoseContextLabels: Record<GlucoseContext, string> = {
  fasting: "Fasting",
  before_meal: "Before meal",
  after_meal: "After meal",
  bedtime: "Bedtime",
  other: "Other"
};

export const glucoseContextOptions: GlucoseContext[] = [
  "fasting",
  "before_meal",
  "after_meal",
  "bedtime",
  "other"
];

export function sortMeasurements(
  measurements: GlucoseMeasurement[]
): GlucoseMeasurement[] {
  return [...measurements].sort(
    (first, second) =>
      new Date(second.measuredAt).getTime() - new Date(first.measuredAt).getTime()
  );
}

// Keep the original canonical values when unchanged rounded fields are saved.
export function parseGlucoseTargetInput(
  lowInput: string,
  highInput: string,
  unit: GlucoseUnit,
  original: GlucoseTarget
): GlucoseTarget | null {
  const parse = (input: string, previous: number) => {
    const cleaned = input.trim().replace(",", ".");
    if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return NaN;
    const value = Number(cleaned);
    const displayedPrevious = Number(formatGlucose(convertGlucose(previous, "mg/dL", unit), unit));
    return value === displayedPrevious ? previous : convertGlucose(value, unit, "mg/dL");
  };
  const low = parse(lowInput, original.low);
  const high = parse(highInput, original.high);
  if (!Number.isFinite(low) || !Number.isFinite(high) || low <= 0 || high <= low) return null;
  return { low, high, unit: "mg/dL" };
}
