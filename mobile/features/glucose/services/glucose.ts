import { t } from "i18next";
import type { GlucoseContext, GlucoseTrend, GlucoseMeasurement, GlucoseTarget, GlucoseUnit, NewGlucoseMeasurement, GlucoseMeasurementChanges } from "../types";
import { createGlucoseMeasurementSchema } from "../schemas/glucoseMeasurement";
import { earliestLogDate } from "../../../utils/date";
import { convertGlucose } from "./glucoseConversion";

export { convertGlucose } from "./glucoseConversion";

export function getGlucoseHistoryRecords(measurements: GlucoseMeasurement[]) {
  return measurements.map((measurement) => ({
    id: measurement.id, measuredAt: measurement.measuredAt,
    category: "Glucose" as const, measurement
  }));
}

export const glucoseUnits: GlucoseUnit[] = ["mmol/L", "mg/dL"];
export const defaultGlucoseUnit: GlucoseUnit = "mmol/L";

export function isGlucoseUnit(value: unknown): value is GlucoseUnit {
  return value === "mmol/L" || value === "mg/dL";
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
  return t("glucose:target.rangeValue", { low: formatGlucose(low, unit), high: formatGlucose(high, unit), unit });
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

const glucoseContextLabelKeys = {
  "before_meal": "glucose:contexts.beforeMealLabel",
  "after_meal": "glucose:contexts.afterMealLabel",
  "bedtime": "glucose:contexts.bedtimeLabel",
  "exercise": "glucose:contexts.exerciseLabel",
  "other": "glucose:contexts.otherLabel",
  "random": "glucose:contexts.otherLabel",
  "fasting": "glucose:contexts.fastingLabel",
  "before_sleep": "glucose:contexts.beforeSleepLabel"
} as const;

export function getGlucoseContextLabels(): Record<GlucoseContext, string> {
  return Object.fromEntries(Object.entries(glucoseContextLabelKeys).map(([value, key]) => [value, t(key)])) as Record<GlucoseContext, string>;
}

// Offer six current choices; random and before_sleep remain readable on legacy records.
export const glucoseContextOptions: GlucoseContext[] = ["fasting", "before_meal", "after_meal", "bedtime", "exercise", "other"];

export function getEditingGlucoseContext(context: GlucoseContext): GlucoseContext {
  if (context === "random") return "other";
  return context === "before_sleep" ? "bedtime" : context;
}

const glucoseTrendLabelKeys = {
  "soaring_high": "glucose:trend.soaringHighLabel",
  "relatively_high": "glucose:trend.relativelyHighLabel",
  "about_same": "glucose:trend.aboutSameLabel",
  "relatively_low": "glucose:trend.relativelyLowLabel",
  "soaring_down": "glucose:trend.soaringDownLabel"
} as const;

export function getGlucoseTrendLabels(): Record<GlucoseTrend, string> {
  return Object.fromEntries(Object.entries(glucoseTrendLabelKeys).map(([value, key]) => [value, t(key)])) as Record<GlucoseTrend, string>;
}
export const glucoseTrendOptions = Object.keys(glucoseTrendLabelKeys) as GlucoseTrend[];
const glucoseTagSuggestionKeys = ["glucose:tagSuggestions.insulinLabel", "glucose:tagSuggestions.medicationLabel", "glucose:tagSuggestions.sickLabel", "glucose:tagSuggestions.stressedLabel", "glucose:tagSuggestions.alcoholLabel", "glucose:tagSuggestions.hypoglycemiaLabel", "glucose:tagSuggestions.hyperglycemiaLabel"] as const;

export function getGlucoseTagSuggestions() {
  return glucoseTagSuggestionKeys.map((key) => t(key));
}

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
  const result = createGlucoseMeasurementSchema(now).safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0].message);
}

export function createGlucoseMeasurement(input: NewGlucoseMeasurement, id: string, now = new Date()): GlucoseMeasurement {
  validateGlucoseMeasurement(input, now);
  if (new Date(input.measuredAt) < earliestLogDate(now)) throw new Error(t("common:dateValidation.tooOld"));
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
  if (Date.parse(next.measuredAt) !== Date.parse(record.measuredAt) && new Date(next.measuredAt) < earliestLogDate(now)) {
    throw new Error(t("common:dateValidation.tooOld"));
  }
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

/** Status identifiers remain independent of their displayed labels. */
export function getGlucoseStatusLabel(status: string | null) {
  switch (status) {
    case "Below range": return t("glucose:status.belowLabel");
    case "In range": return t("glucose:status.withinLabel");
    case "Above range": return t("glucose:status.aboveLabel");
    default: return status;
  }
}
