import { t } from "i18next";
import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { useGlucose } from "./GlucoseProvider";
import { useGlucoseNavigation } from "./useGlucoseView";
import { useGlucoseValidationScroll } from "./useGlucoseValidationScroll";
import { useGlucoseFormFields } from "./useGlucoseFormFields";
import { changeGlucoseDraftUnit, createGlucoseFormDraft, prepareNewGlucoseMeasurement } from "../services/glucoseForm";
import { getGlucoseStatus, parseGlucoseValue } from "../services/glucose";
import { getGlucoseFormErrors, validateNewGlucoseForm } from "../schemas/glucoseForm";
import type { GlucoseFormDraft, GlucoseFormErrors, GlucoseUnit } from "../types";

export function useAddGlucoseForm() {
  const { submitMeasurement, preferredUnit, target } = useGlucose();
  const router = useGlucoseNavigation();
  const validationScroll = useGlucoseValidationScroll();
  const fields = useGlucoseFormFields(() => createGlucoseFormDraft(preferredUnit));
  const [submitted, setSubmitted] = useState(false);
  const savingRef = useRef(false);
  const submission = useMutation({
    mutationFn: () => submitMeasurement(prepareNewGlucoseMeasurement(fields.draft, fields.tagsForSave)),
    retry: false,
    networkMode: "always"
  });
  const [touched, setTouched] = useState<Partial<Record<keyof GlucoseFormDraft, boolean>>>({});
  const errors = getGlucoseFormErrors(validateNewGlucoseForm(fields.draft));
  const fieldErrors: GlucoseFormErrors = {};
  for (const field of Object.keys(errors) as (keyof GlucoseFormDraft)[]) {
    if (submitted || touched[field]) fieldErrors[field] = errors[field];
  }
  const value = parseGlucoseValue(fields.draft.valueInput);
  const status = value === null ? null : getGlucoseStatus({ value, unit: fields.draft.unit }, target);
  return {
    validationScroll,
    fields: { ...fields, fieldErrors, error: fields.error ?? submission.error?.message ?? null },
    isSaving: submission.isPending,
    blurField: (field: keyof GlucoseFormDraft) => setTouched((current) => ({ ...current, [field]: true })),
    statusText: errors.valueInput || !status ? null : status === "In range" ? t("glucose:entry.withinTargetMessage") : status === "Below range" ? t("glucose:entry.belowTargetMessage") : t("glucose:entry.aboveTargetMessage"),
    changeUnit: (unit: GlucoseUnit) => {
      fields.setDraft((draft) => changeGlucoseDraftUnit(draft, unit));
      fields.setError(null);
      submission.reset();
    },
    save: async () => {
      if (savingRef.current) return;
      setSubmitted(true);
      fields.setError(null);
      submission.reset();
      // Recheck the current draft on every press; never navigate with errors.
      const validation = validateNewGlucoseForm(fields.draft);
      if (!validation.success) {
        validationScroll.revealErrors(getGlucoseFormErrors(validation));
        return;
      }
      savingRef.current = true;
      try {
        await submission.mutateAsync(undefined, { onSuccess: () => router.replace("/today") });
      } catch {
        // TanStack retains the error for display; keep the user's draft intact.
      } finally {
        savingRef.current = false;
      }
    }
  };
}
