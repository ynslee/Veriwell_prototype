import { t } from "i18next";
import type { GlucoseFormDraft, GlucoseMeasurement, GlucoseMeasurementChanges, GlucoseTrend, GlucoseUnit, NewGlucoseMeasurement } from "../types";
import { buildMeasuredAt, getMeasurementDateTimeInputs } from "../../../utils/date";
import { convertGlucose, formatGlucose, formatMeasurementValue, getEditingGlucoseContext, normalizeGlucoseTags, parseGlucoseValue } from "./glucose";
import { validateNewGlucoseForm } from "../schemas/glucoseForm";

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
  return { ...draft, unit };
}

export function toggleGlucoseFormTag(tags: string[], tag: string): string[] {
  return tags.some((item) => item.toLowerCase() === tag.toLowerCase())
    ? tags.filter((item) => item.toLowerCase() !== tag.toLowerCase())
    : normalizeGlucoseTags([...tags, tag]);
}

export function getGlucoseDraftReading(draft: GlucoseFormDraft, initial: GlucoseFormDraft, measurement?: GlucoseMeasurement) {
  const unchangedValue = measurement && draft.unit === initial.unit && draft.valueInput === initial.valueInput;
  const unchangedTime = measurement && draft.dateInput.trim() === initial.dateInput && draft.timeInput.trim() === initial.timeInput;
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
  if (value === null) throw new Error(t("glucose:errors.inputValue"));
  if (!draft.context) throw new Error(t("glucose:errors.requiredContext"));
  const measuredAt = buildMeasuredAt(draft.dateInput, draft.timeInput);
  if (!measuredAt) throw new Error(t("glucose:errors.newDateTime"));
  return { value, unit: draft.unit, context: draft.context, measuredAt, note: draft.noteInput, tags, source: "manual" };
}

export function prepareGlucoseMeasurementChanges(measurement: GlucoseMeasurement, draft: GlucoseFormDraft, initial: GlucoseFormDraft, tags: string[], trend?: GlucoseTrend, trendSource?: GlucoseMeasurement["trendSource"]): GlucoseMeasurementChanges {
  const result = validateNewGlucoseForm(draft, new Date(), initial);
  if (!result.success) throw new Error(result.error.issues[0].message);
  const value = parseGlucoseValue(draft.valueInput);
  if (value === null) throw new Error(t("glucose:errors.positiveEditValue"));
  const reading = getGlucoseDraftReading(draft, initial, measurement);
  if (!reading.measuredAt) throw new Error(t("glucose:errors.editDateTime"));
  if (!draft.context) throw new Error(t("glucose:errors.requiredContext"));
  return {
    value: reading.value ?? value, unit: reading.unit, measuredAt: reading.measuredAt,
    context: draft.context === initial.context ? measurement.context : draft.context,
    note: draft.noteInput, tags, trend, trendSource
  };
}
