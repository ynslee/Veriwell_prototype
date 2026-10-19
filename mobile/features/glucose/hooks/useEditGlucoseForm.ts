import { useState } from "react";
import { Alert } from "react-native";

import { useGlucose } from "./GlucoseProvider";
import { useGlucoseNavigation } from "./useGlucoseView";
import { useGlucoseFormFields } from "./useGlucoseFormFields";
import { useGlucoseTrendSuggestion } from "./useGlucoseTrendSuggestion";
import { createGlucoseFormDraft, getGlucoseDraftEquivalent, getGlucoseDraftReading, prepareGlucoseMeasurementChanges } from "../services/glucoseForm";
import { glucoseTrendLabels, glucoseTrendOptions } from "../services/glucose";
import { getGlucoseFormErrors, validateNewGlucoseForm } from "../schema/glucoseForm";
import type { GlucoseFormDraft, GlucoseFormErrors, GlucoseUnit } from "../types";

export function useEditGlucoseForm(measurementId?: string) {
  const router = useGlucoseNavigation();
  const { measurements, preferredUnit, updateMeasurement, deleteMeasurement } = useGlucose();
  const measurement = measurements.find((item) => item.id === measurementId);
  const fields = useGlucoseFormFields(() => createGlucoseFormDraft(preferredUnit, measurement));
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<keyof GlucoseFormDraft, boolean>>>({});
  const errors = getGlucoseFormErrors(validateNewGlucoseForm(fields.draft));
  const fieldErrors: GlucoseFormErrors = {};
  for (const field of Object.keys(errors) as (keyof GlucoseFormDraft)[]) {
    if (submitted || touched[field]) fieldErrors[field] = errors[field];
  }
  const reading = getGlucoseDraftReading(fields.draft, fields.initial, measurement);
  const trendSuggestion = useGlucoseTrendSuggestion(measurement, reading.value, reading.unit, reading.measuredAt);
  const otherUnit: GlucoseUnit = fields.draft.unit === "mmol/L" ? "mg/dL" : "mmol/L";
  const equivalent = getGlucoseDraftEquivalent(fields.draft, fields.initial, measurement, otherUnit);
  const trendHelp = trendSuggestion.overridden
    ? (trendSuggestion.status === "unavailable" ? "Selected manually. Server suggestions are not connected yet." : "Your selection. You can use the server suggestion again.")
    : trendSuggestion.status === "loading" ? "Checking the same-day trend…"
    : trendSuggestion.status === "ready" ? "Suggested by server using an earlier reading from this day."
    : trendSuggestion.status === "empty" ? "No earlier same-day reading available. You can select a trend."
    : trendSuggestion.status === "error" ? "Could not load the server suggestion. You can select a trend."
    : trendSuggestion.status === "invalid" ? "Enter a valid value, date, and time to check the trend."
    : "Server suggestions are not connected yet. You can select a trend.";
  const close = () => router.back();
  return {
    fields: { ...fields, fieldErrors },
    blurField: (field: keyof GlucoseFormDraft) => setTouched((current) => ({ ...current, [field]: true })),
    available: Boolean(measurement),
    equivalentText: equivalent === null ? "Enter a value to see the conversion" : `≈ ${equivalent} ${otherUnit}`,
    trendOptions: glucoseTrendOptions.map((value) => ({ value, label: glucoseTrendLabels[value], selected: trendSuggestion.trend === value })),
    trendLabel: trendSuggestion.trend ? glucoseTrendLabels[trendSuggestion.trend] : "No trend selected",
    trendHelp,
    selectTrend: trendSuggestion.selectTrend,
    showServerTrendAction: trendSuggestion.overridden && trendSuggestion.status !== "unavailable",
    useServerTrend: trendSuggestion.useServerTrend,
    sourceLabel: measurement?.source === "manual" ? "Manual entry" : "Device",
    createdAtLabel: measurement ? new Date(measurement.createdAt).toLocaleString() : "",
    updatedAtLabel: measurement ? new Date(measurement.updatedAt).toLocaleString() : "",
    close,
    save: () => {
      if (!measurement) return;
      setSubmitted(true);
      fields.setError(null);
      if (!validateNewGlucoseForm(fields.draft).success) return;
      try {
        updateMeasurement(measurement.id, prepareGlucoseMeasurementChanges(measurement, fields.draft, fields.initial, fields.tagsForSave, trendSuggestion.trend, trendSuggestion.trendSource));
        close();
      } catch (error) {
        fields.setError(error instanceof Error ? error.message : "Could not save this reading.");
      }
    },
    confirmDelete: () => {
      if (!measurement) return;
      Alert.alert("Delete glucose reading", "This reading will be removed from the local history.", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => { deleteMeasurement(measurement.id); close(); } }
      ]);
    }
  };
}
