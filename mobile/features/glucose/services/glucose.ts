import type { GlucoseContext, GlucoseTrend, GlucoseMeasurement, GlucoseTarget, GlucoseUnit, NewGlucoseMeasurement, GlucoseMeasurementChanges } from "../types";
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
  measurement: Pick<GlucoseMeasurement, "value" | "unit">,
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
  before_meal: "Before meal",
  after_meal: "After meal",
  bedtime: "Bedtime",
  exercise: "Exercise",
  other: "Other",
  random: "Other",
  fasting: "Fasting",
  before_sleep: "Before sleep"
};

// Offer six current choices; random and before_sleep remain readable on legacy records.
export const glucoseContextOptions: GlucoseContext[] = ["fasting", "before_meal", "after_meal", "bedtime", "exercise", "other"];

export function getEditingGlucoseContext(context: GlucoseContext): GlucoseContext {
  if (context === "random") return "other";
  return context === "before_sleep" ? "bedtime" : context;
}

export const glucoseTrendLabels: Record<GlucoseTrend, string> = {
  soaring_high: "Soaring high",
  relatively_high: "Relatively high",
  about_same: "About same",
  relatively_low: "Relatively low",
  soaring_down: "Soaring down"
};
export const glucoseTrendOptions = Object.keys(glucoseTrendLabels) as GlucoseTrend[];
export const glucoseTagSuggestions = ["Insulin", "Medication", "Sick", "Stressed", "Alcohol", "Hypoglycemia", "Hyperglycemia"];

export function normalizeGlucoseTags(tags: string[]): string[] {
  const seen = new Set<string>();
  return tags.map((tag) => tag.trim()).filter((tag) => {
    const key = tag.toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Plain positive decimals only; accept either decimal separator, never exponent/hex notation. */
export function parseGlucoseValue(input: string): number | null {
  const cleaned = input.trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 ? value : null;
}



export function validateGlucoseMeasurement(input: NewGlucoseMeasurement, now = new Date()): void {
  if (!isGlucoseUnit(input.unit)) throw new Error("Choose a supported glucose unit.");
  const convertedValues = glucoseUnits.map((unit) => convertGlucose(input.value, input.unit, unit));
  if (convertedValues.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new Error("Enter a finite glucose value greater than zero.");
  }
  if (!Object.prototype.hasOwnProperty.call(glucoseContextLabels, input.context)) throw new Error("Choose a glucose context.");
  if (input.trend !== undefined && !glucoseTrendOptions.includes(input.trend)) throw new Error("Choose a valid trend.");
  if (input.trendSource !== undefined && input.trendSource !== "server" && input.trendSource !== "user") throw new Error("Choose a valid trend source.");
  if (input.tags !== undefined && (!Array.isArray(input.tags) || input.tags.some((tag) => typeof tag !== "string"))) {
    throw new Error("Tags must contain text labels.");
  }
  if (input.source !== "manual" && input.source !== "device") throw new Error("Choose a valid measurement source.");
  const measuredAt = new Date(input.measuredAt).getTime();
  if (!Number.isFinite(measuredAt) ||
      new Date(measuredAt).toISOString().replace(".000Z", "Z") !== input.measuredAt.replace(".000Z", "Z")) {
    throw new Error("Enter a valid UTC measurement timestamp.");
  }
  if (measuredAt > now.getTime()) throw new Error("Measurement time cannot be in the future.");
  if (input.note !== undefined && typeof input.note !== "string") throw new Error("Enter a text note.");
}

export function createGlucoseMeasurement(input: NewGlucoseMeasurement, id: string, now = new Date()): GlucoseMeasurement {
  validateGlucoseMeasurement(input, now);
  const timestamp = now.toISOString();
  return { ...input, id, note: input.note?.trim() || undefined, tags: input.tags ? normalizeGlucoseTags(input.tags) : undefined, createdAt: timestamp, updatedAt: timestamp };
}

export function editGlucoseMeasurement(record: GlucoseMeasurement, changes: GlucoseMeasurementChanges, now = new Date()): GlucoseMeasurement {
  // Explicitly allow editable fields only; provenance and creation metadata are immutable.
  const next = {
    ...record,
    value: changes.value ?? record.value,
    unit: changes.unit ?? record.unit,
    context: changes.context ?? record.context,
    measuredAt: changes.measuredAt ?? record.measuredAt,
    note: "note" in changes ? changes.note : record.note,
    trend: "trend" in changes ? changes.trend : record.trend,
    trendSource: "trendSource" in changes ? changes.trendSource : record.trendSource,
    tags: "tags" in changes ? changes.tags : record.tags
  };
  validateGlucoseMeasurement(next, now);
  return { ...next, note: next.note?.trim() || undefined, tags: next.tags ? normalizeGlucoseTags(next.tags) : undefined, updatedAt: now.toISOString() };
}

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
