import { t } from "i18next";
import { getFormattingLanguage } from "../../../src/i18n/format";
import type { GlucoseMeasurement, GlucoseTrendRequest, GlucoseTrendSuggestion } from "../types";
import type { GlucoseTrendBackend } from "../api/glucoseMeasurements";
import { glucoseTrendOptions, validateGlucoseMeasurement } from "./glucose";

export type { GlucoseTrendBackend } from "../api/glucoseMeasurements";

export function buildGlucoseTrendRequest(
  measurementId: string,
  reading: Pick<GlucoseMeasurement, "value" | "unit" | "measuredAt">
): GlucoseTrendRequest | null {
  try {
    validateGlucoseMeasurement({ ...reading, context: "other", source: "manual" });
  } catch {
    return null;
  }
  const dayStart = new Date(reading.measuredAt);
  dayStart.setHours(0, 0, 0, 0);
  return {
    ...reading, measurementId, dayStartAt: dayStart.toISOString(),
    timeZone: Intl.DateTimeFormat(getFormattingLanguage()).resolvedOptions().timeZone
  };
}

export async function requestGlucoseTrend(
  backend: GlucoseTrendBackend | undefined,
  request: GlucoseTrendRequest
): Promise<GlucoseTrendSuggestion | null> {
  if (!backend) return null;
  const suggestion = await backend(request);
  if (suggestion.trend === null) return suggestion;
  const comparedAt = Date.parse(suggestion.comparedMeasuredAt ?? "");
  if (!glucoseTrendOptions.includes(suggestion.trend) ||
      !suggestion.comparedMeasurementId || suggestion.comparedMeasurementId === request.measurementId ||
      !Number.isFinite(comparedAt) || comparedAt < Date.parse(request.dayStartAt) ||
      comparedAt >= Date.parse(request.measuredAt)) {
    throw new Error(t("glucose:errors.invalidSuggestion"));
  }
  return suggestion;
}
