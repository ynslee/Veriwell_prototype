import type { GlucoseFormDraft, GlucoseMeasurement, GlucoseMeasurementChanges, GlucoseTrend, GlucoseUnit, NewGlucoseMeasurement } from "../types";
import { buildMeasuredAt, getMeasurementDateTimeInputs } from "../../../utils/date";
import { convertGlucose, formatGlucose, formatMeasurementValue, getEditingGlucoseContext, normalizeGlucoseTags, parseGlucoseValue } from "./glucose";
import { validateNewGlucoseForm } from "../schema/glucoseForm";

export function createGlucoseFormDraft(unit: GlucoseUnit, measurement?: GlucoseMeasurement): GlucoseFormDraft {
  const when = getMeasurementDateTimeInputs(measurement?.measuredAt ?? new Date().toISOString());
  return {
    unit,
    valueInput: measurement ? formatMeasurementValue(measurement, unit) : "",
    context: measurement ? getEditingGlucoseContext(measurement.context) : null,
    dateInput: when.date,
    timeInput: when.time,
    noteInput: measurement?.note ?? "",
    tags: [...(measurement?.tags ?? [])]
  };
}

export function changeGlucoseDraftUnit(draft: GlucoseFormDraft, unit: GlucoseUnit): GlucoseFormDraft {
  const value = parseGlucoseValue(draft.valueInput);
  return {
    ...draft, unit,
    valueInput: unit !== draft.unit && value !== null ? String(convertGlucose(value, draft.unit, unit)) : draft.valueInput
  };
}

export function toggleGlucoseFormTag(tags: string[], tag: string): string[] {
  return tags.some((item) => item.toLowerCase() === tag.toLowerCase())
    ? tags.filter((item) => item.toLowerCase() !== tag.toLowerCase())
    : normalizeGlucoseTags([...tags, tag]);
}

export function getGlucoseDraftReading(draft: GlucoseFormDraft, initial: GlucoseFormDraft, measurement?: GlucoseMeasurement) {
  const unchangedValue = measurement && draft.valueInput === initial.valueInput;
  const unchangedTime = measurement && draft.dateInput === initial.dateInput && draft.timeInput === initial.timeInput;
  return {
    value: unchangedValue ? measurement.value : parseGlucoseValue(draft.valueInput),
    unit: unchangedValue ? measurement.unit : draft.unit,
    measuredAt: unchangedTime ? measurement.measuredAt : buildMeasuredAt(draft.dateInput, draft.timeInput)
  };
}

export function getGlucoseDraftEquivalent(draft: GlucoseFormDraft, initial: GlucoseFormDraft, measurement: GlucoseMeasurement | undefined, unit: GlucoseUnit): string | null {
  const reading = getGlucoseDraftReading(draft, initial, measurement);
  return reading.value === null ? null : formatGlucose(convertGlucose(reading.value, reading.unit, unit), unit);
}

export function prepareNewGlucoseMeasurement(draft: GlucoseFormDraft, tags: string[]): NewGlucoseMeasurement {
  const result = validateNewGlucoseForm(draft);
  if (!result.success) throw new Error(result.error.issues[0].message);
  const value = parseGlucoseValue(draft.valueInput);
  if (value === null) throw new Error("Enter a positive glucose value using digits and a decimal separator.");
  if (!draft.context) throw new Error("Choose a glucose context.");
  const measuredAt = buildMeasuredAt(draft.dateInput, draft.timeInput);
  if (!measuredAt) throw new Error("Use Today or DD-MM-YYYY for date, and HH:MM for time.");
  return { value, unit: draft.unit, context: draft.context, measuredAt, note: draft.noteInput, tags, source: "manual" };
}

export function prepareGlucoseMeasurementChanges(measurement: GlucoseMeasurement, draft: GlucoseFormDraft, initial: GlucoseFormDraft, tags: string[], trend?: GlucoseTrend, trendSource?: GlucoseMeasurement["trendSource"]): GlucoseMeasurementChanges {
  const result = validateNewGlucoseForm(draft);
  if (!result.success) throw new Error(result.error.issues[0].message);
  const value = parseGlucoseValue(draft.valueInput);
  if (value === null) throw new Error("Enter a glucose value greater than zero.");
  const reading = getGlucoseDraftReading(draft, initial, measurement);
  if (!reading.measuredAt) throw new Error("Use DD-MM-YYYY for date and HH:MM for time.");
  if (!draft.context) throw new Error("Choose a glucose context.");
  return {
    value: reading.value ?? value, unit: reading.unit, measuredAt: reading.measuredAt,
    context: draft.context === initial.context ? measurement.context : draft.context,
    note: draft.noteInput, tags, trend, trendSource
  };
}
