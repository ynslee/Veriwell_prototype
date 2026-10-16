import { useGlucose } from "./GlucoseProvider";
import { useGlucoseNavigation } from "./useGlucoseView";
import { useGlucoseFormFields } from "./useGlucoseFormFields";
import { changeGlucoseDraftUnit, createGlucoseFormDraft, prepareNewGlucoseMeasurement } from "../services/glucoseForm";
import { getGlucoseStatus, parseGlucoseValue } from "../services/glucose";
import type { GlucoseUnit } from "../types";

export function useAddGlucoseForm() {
  const { addMeasurement, preferredUnit, target } = useGlucose();
  const router = useGlucoseNavigation();
  const fields = useGlucoseFormFields(() => createGlucoseFormDraft(preferredUnit));
  const value = parseGlucoseValue(fields.draft.valueInput);
  const status = value === null ? null : getGlucoseStatus({ value, unit: fields.draft.unit }, target);
  return {
    fields,
    statusText: !status ? null : status === "In range" ? "Within your target range." : `${status} for your target. You can still save this reading.`,
    changeUnit: (unit: GlucoseUnit) => {
      fields.setDraft((draft) => changeGlucoseDraftUnit(draft, unit));
      fields.setError(null);
    },
    save: () => {
      try {
        addMeasurement(prepareNewGlucoseMeasurement(fields.draft, fields.tagsForSave));
        router.replace("/today");
      } catch (error) {
        fields.setError(error instanceof Error ? error.message : "Could not save this reading.");
      }
    }
  };
}
