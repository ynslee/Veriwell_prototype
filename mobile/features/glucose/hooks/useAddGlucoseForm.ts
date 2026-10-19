import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { useGlucose } from "./GlucoseProvider";
import { useGlucoseNavigation } from "./useGlucoseView";
import { useGlucoseFormFields } from "./useGlucoseFormFields";
import { changeGlucoseDraftUnit, createGlucoseFormDraft, prepareNewGlucoseMeasurement } from "../services/glucoseForm";
import { formatGlucose, getGlucoseStatus, parseGlucoseValue } from "../services/glucose";
import { getGlucoseFormErrors, validateNewGlucoseForm } from "../schema/glucoseForm";
import type { GlucoseFormDraft, GlucoseFormErrors, GlucoseUnit } from "../types";

export function useAddGlucoseForm() {
  const { submitMeasurement, preferredUnit, target } = useGlucose();
  const router = useGlucoseNavigation();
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
    fields: { ...fields, fieldErrors, error: fields.error ?? submission.error?.message ?? null },
    isSaving: submission.isPending,
    blurField: (field: keyof GlucoseFormDraft) => setTouched((current) => ({ ...current, [field]: true })),
    statusText: errors.valueInput || !status ? null : status === "In range" ? "Within your target range." : `${status} for your target. You can still save this reading.`,
    changeUnit: (unit: GlucoseUnit) => {
      fields.setDraft((draft) => {
        const changed = changeGlucoseDraftUnit(draft, unit);
        const converted = parseGlucoseValue(changed.valueInput);
        return unit !== draft.unit && converted !== null
          ? { ...changed, valueInput: String(Number(formatGlucose(converted, unit))) }
          : changed;
      });
      fields.setError(null);
      submission.reset();
    },
    save: async () => {
      if (savingRef.current) return;
      setSubmitted(true);
      fields.setError(null);
      submission.reset();
      // Recheck the current draft on every press; never navigate with errors.
      if (!validateNewGlucoseForm(fields.draft).success) return;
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
