import { t } from "i18next";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { useState } from "react";
import { Alert, Platform } from "react-native";

import { useGlucose } from "./GlucoseProvider";
import { useGlucoseNavigation } from "./useGlucoseView";
import { useGlucoseValidationScroll } from "./useGlucoseValidationScroll";
import { useGlucoseFormFields } from "./useGlucoseFormFields";
import { useGlucoseTrendSuggestion } from "./useGlucoseTrendSuggestion";
import { changeGlucoseDraftUnit, createGlucoseFormDraft, getGlucoseDraftEquivalent, getGlucoseDraftReading, prepareGlucoseMeasurementChanges } from "../services/glucoseForm";
import { getGlucoseTrendLabels, glucoseTrendOptions } from "../services/glucose";
import { getGlucoseFormErrors, validateNewGlucoseForm } from "../schemas/glucoseForm";
import type { GlucoseFormDraft, GlucoseFormErrors, GlucoseUnit } from "../types";

export function useEditGlucoseForm(measurementId?: string, reviewFirst = false) {
  const { formatDateTime } = useTimePreferences();
  const router = useGlucoseNavigation();
  const validationScroll = useGlucoseValidationScroll();
  const { measurements, preferredUnit, updateMeasurement, deleteMeasurement, isRemote } = useGlucose();
  const measurement = measurements.find((item) => item.id === measurementId);
  const [editing, setEditing] = useState(!reviewFirst);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const fields = useGlucoseFormFields(() => createGlucoseFormDraft(preferredUnit, measurement));
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<keyof GlucoseFormDraft, boolean>>>({});
  const errors = getGlucoseFormErrors(validateNewGlucoseForm(fields.draft, new Date(), fields.initial));
  const fieldErrors: GlucoseFormErrors = {};
  for (const field of Object.keys(errors) as (keyof GlucoseFormDraft)[]) {
    if (submitted || touched[field]) fieldErrors[field] = errors[field];
  }
  const reading = getGlucoseDraftReading(fields.draft, fields.initial, measurement);
  const trendSuggestion = useGlucoseTrendSuggestion(measurement, reading.value, reading.unit, reading.measuredAt);
  const otherUnit: GlucoseUnit = fields.draft.unit === "mmol/L" ? "mg/dL" : "mmol/L";
  const equivalent = getGlucoseDraftEquivalent(fields.draft, fields.initial, measurement, otherUnit);
  const trendHelp = trendSuggestion.overridden
    ? (trendSuggestion.status === "unavailable" ? t("glucose:trend.manualUnavailableHelp") : t("glucose:trend.manualHelp"))
    : trendSuggestion.status === "loading" ? t("glucose:trend.loadingHelp")
    : trendSuggestion.status === "ready" ? t("glucose:trend.readyHelp")
    : trendSuggestion.status === "empty" ? t("glucose:trend.emptyHelp")
    : trendSuggestion.status === "error" ? t("glucose:trend.errorHelp")
    : trendSuggestion.status === "invalid" ? t("glucose:trend.invalidHelp")
    : t("glucose:trend.unavailableHelp");
  const close = () => router.back();
  return {
    editing, startEditing: () => setEditing(true),
    validationScroll,
    fields: { ...fields, fieldErrors },
    blurField: (field: keyof GlucoseFormDraft) => setTouched((current) => ({ ...current, [field]: true })),
    available: Boolean(measurement),
    changeUnit: (unit: GlucoseUnit) => {
      fields.setDraft((draft) => changeGlucoseDraftUnit(draft, unit));
      fields.setError(null);
    },
    equivalentText: equivalent === null ? t("glucose:details.conversionPrompt") : t("glucose:details.conversionLabel", { value: equivalent, unit: otherUnit }),
    trendOptions: glucoseTrendOptions.map((value) => ({ value, label: getGlucoseTrendLabels()[value], selected: trendSuggestion.trend === value })),
    trendLabel: trendSuggestion.trend ? getGlucoseTrendLabels()[trendSuggestion.trend] : t("glucose:trend.unselectedLabel"),
    trendHelp,
    selectTrend: trendSuggestion.selectTrend,
    showServerTrendAction: trendSuggestion.overridden && trendSuggestion.status !== "unavailable",
    useServerTrend: trendSuggestion.useServerTrend,
    sourceLabel: measurement?.source === "manual" ? t("glucose:details.manualSource") : t("glucose:details.deviceSource"),
    createdAtLabel: measurement ? formatDateTime(measurement.createdAt) : "",
    updatedAtLabel: measurement ? formatDateTime(measurement.updatedAt) : "",
    saving,
    deleting,
    close,
    save: () => {
      if (!measurement || saving || deleting) return;
      setSubmitted(true);
      fields.setError(null);
      const validation = validateNewGlucoseForm(fields.draft, new Date(), fields.initial);
      if (!validation.success) {
        validationScroll.revealErrors(getGlucoseFormErrors(validation));
        return;
      }
      let changes: ReturnType<typeof prepareGlucoseMeasurementChanges>;
      try {
        changes = prepareGlucoseMeasurementChanges(measurement, fields.draft, fields.initial, fields.tagsForSave, trendSuggestion.trend, trendSuggestion.trendSource);
      } catch (error) {
        fields.setError(error instanceof Error ? error.message : t("glucose:errors.saveFailed"));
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
            fields.setError(error instanceof Error ? error.message : t("glucose:errors.saveFailed"));
          });
        return;
      }
      try {
        updateMeasurement(measurement.id, changes);
        close();
      } catch (error) {
        fields.setError(error instanceof Error ? error.message : t("glucose:errors.saveFailed"));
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
          fields.setError(error instanceof Error ? error.message : t("glucose:errors.deleteFailed"));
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
          fields.setError(error instanceof Error ? error.message : t("glucose:errors.deleteFailed"));
        }
      };
      const message = isRemote ? t("glucose:details.remoteDeleteMessage") : t("glucose:details.localDeleteMessage");
      if (Platform.OS === "web") {
        // React Native's Alert.alert has no confirmation UI on web.
        if (typeof window !== "undefined" && window.confirm(isRemote ? t("glucose:details.remoteDeleteWebPrompt") : t("glucose:details.localDeleteWebPrompt"))) {
          deleteConfirmed();
        }
        return;
      }
      Alert.alert(t("glucose:details.deleteTitle"), message, [
        { text: t("common:actions.cancel"), style: "cancel" },
        { text: t("common:actions.delete"), style: "destructive", onPress: deleteConfirmed }
      ]);
    }
  };
}
