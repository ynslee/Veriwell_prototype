import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { useState } from "react";
import { Alert, Platform } from "react-native";

import { useGlucose } from "./GlucoseProvider";
import { useGlucoseNavigation } from "./useGlucoseView";
import { useGlucoseValidationScroll } from "./useGlucoseValidationScroll";
import { useGlucoseFormFields } from "./useGlucoseFormFields";
import { useGlucoseTrendSuggestion } from "./useGlucoseTrendSuggestion";
import { changeGlucoseDraftUnit, createGlucoseFormDraft, getGlucoseDraftEquivalent, getGlucoseDraftReading, prepareGlucoseMeasurementChanges } from "../services/glucoseForm";
import { glucoseTrendLabels, glucoseTrendOptions } from "../services/glucose";
import { getGlucoseFormErrors, validateNewGlucoseForm } from "../schema/glucoseForm";
import type { GlucoseFormDraft, GlucoseFormErrors, GlucoseUnit } from "../types";

export function useEditGlucoseForm(measurementId?: string) {
  const { formatDateTime } = useTimePreferences();
  const router = useGlucoseNavigation();
  const validationScroll = useGlucoseValidationScroll();
  const { measurements, preferredUnit, updateMeasurement, deleteMeasurement, isRemote } = useGlucose();
  const measurement = measurements.find((item) => item.id === measurementId);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
    validationScroll,
    fields: { ...fields, fieldErrors },
    blurField: (field: keyof GlucoseFormDraft) => setTouched((current) => ({ ...current, [field]: true })),
    available: Boolean(measurement),
    changeUnit: (unit: GlucoseUnit) => {
      fields.setDraft((draft) => changeGlucoseDraftUnit(draft, unit));
      fields.setError(null);
    },
    equivalentText: equivalent === null ? "Enter a value to see the conversion" : `≈ ${equivalent} ${otherUnit}`,
    trendOptions: glucoseTrendOptions.map((value) => ({ value, label: glucoseTrendLabels[value], selected: trendSuggestion.trend === value })),
    trendLabel: trendSuggestion.trend ? glucoseTrendLabels[trendSuggestion.trend] : "No trend selected",
    trendHelp,
    selectTrend: trendSuggestion.selectTrend,
    showServerTrendAction: trendSuggestion.overridden && trendSuggestion.status !== "unavailable",
    useServerTrend: trendSuggestion.useServerTrend,
    sourceLabel: measurement?.source === "manual" ? "Manual entry" : "Device",
    createdAtLabel: measurement ? formatDateTime(measurement.createdAt) : "",
    updatedAtLabel: measurement ? formatDateTime(measurement.updatedAt) : "",
    saving,
    deleting,
    close,
    save: () => {
      if (!measurement || saving || deleting) return;
      setSubmitted(true);
      fields.setError(null);
      const validation = validateNewGlucoseForm(fields.draft);
      if (!validation.success) {
        validationScroll.revealErrors(getGlucoseFormErrors(validation));
        return;
      }
      let changes: ReturnType<typeof prepareGlucoseMeasurementChanges>;
      try {
        changes = prepareGlucoseMeasurementChanges(measurement, fields.draft, fields.initial, fields.tagsForSave, trendSuggestion.trend, trendSuggestion.trendSource);
      } catch (error) {
        fields.setError(error instanceof Error ? error.message : "Could not save this reading.");
        return;
      }
      if (isRemote) {
        setSaving(true);
        void Promise.resolve(updateMeasurement(measurement.id, changes))
          .then(() => {
            setSaving(false);
            close();
          })
          .catch((error: unknown) => {
            setSaving(false);
            fields.setError(error instanceof Error ? error.message : "Could not save this reading.");
          });
        return;
      }
      try {
        updateMeasurement(measurement.id, changes);
        close();
      } catch (error) {
        fields.setError(error instanceof Error ? error.message : "Could not save this reading.");
      }
    },
    confirmDelete: () => {
      if (!measurement || saving || deleting) return;
      const deleteConfirmed = () => {
        if (isRemote) {
          void performRemoteDelete();
          return;
        }
        try {
          deleteMeasurement(measurement.id);
          close();
        } catch (error) {
          fields.setError(error instanceof Error ? error.message : "Could not delete this reading.");
        }
      };
      const performRemoteDelete = async () => {
        setDeleting(true);
        fields.setError(null);
        try {
          await deleteMeasurement(measurement.id);
          setDeleting(false);
          close();
        } catch (error) {
          setDeleting(false);
          fields.setError(error instanceof Error ? error.message : "Could not delete this reading.");
        }
      };
      const message = isRemote ? "This reading will be permanently removed from your account." : "This reading will be removed from the local history.";
      if (Platform.OS === "web") {
        // React Native's Alert.alert has no confirmation UI on web.
        if (typeof window !== "undefined" && window.confirm(`Delete glucose reading?\n\n${message}`)) {
          deleteConfirmed();
        }
        return;
      }
      Alert.alert("Delete glucose reading", message, [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: deleteConfirmed }
      ]);
    }
  };
}
