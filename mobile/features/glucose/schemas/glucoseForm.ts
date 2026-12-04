import { t } from "i18next";
import { z } from "zod";

import type { GlucoseContext, GlucoseFormDraft, GlucoseFormErrors } from "../types";
import { validateLogDateTime } from "../../../utils/date";
import { convertGlucose, getGlucoseContextLabels, parseGlucoseValue } from "../services/glucose";

/** Validate local form inputs together so Save can report every invalid field. */
export function createNewGlucoseFormSchema(now = new Date(), original?: Pick<GlucoseFormDraft, "dateInput" | "timeInput">) {
  return z.object({
    valueInput: z.string(),
    unit: z.enum(["mg/dL", "mmol/L"]),
    context: z.enum(Object.keys(getGlucoseContextLabels()) as [GlucoseContext, ...GlucoseContext[]]).nullable(),
    dateInput: z.string(),
    timeInput: z.string(),
    noteInput: z.string(),
    tags: z.array(z.string())
  }).superRefine((data, ctx) => {
    const issue = (field: keyof GlucoseFormDraft, message: string) =>
      ctx.addIssue({ code: "custom", path: [field], message });
    const value = parseGlucoseValue(data.valueInput);
    const input = data.valueInput.trim();
    if (!input) {
      issue("valueInput", t("glucose:errors.positiveValue"));
    } else if (data.unit === "mg/dL" && !/^\d+$/.test(input)) {
      issue("valueInput", t("glucose:errors.integerValue"));
    } else if (data.unit === "mmol/L" && /[^\d.,]/.test(input)) {
      issue("valueInput", t("glucose:errors.decimalValue"));
    } else if (data.unit === "mmol/L" && !/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(input)) {
      issue("valueInput", t("glucose:errors.invalidValueFormat"));
    } else if (Number(input.replace(",", ".")) === 0) {
      issue("valueInput", t("glucose:errors.zeroValue", { unit: data.unit }));
    } else if (value === null || !Number.isFinite(convertGlucose(value, data.unit, data.unit === "mg/dL" ? "mmol/L" : "mg/dL"))) {
      issue("valueInput", t("glucose:errors.positiveValue"));
    } else if (data.unit === "mmol/L" && !/^(?:\d+(?:[.,]\d)?|[.,]\d)$/.test(input)) {
      issue("valueInput", t("glucose:errors.singleDecimal"));
    }
    if (!data.context) issue("context", t("glucose:errors.requiredContext"));

    const previous = original && { date: original.dateInput, time: original.timeInput };
    const { errors } = validateLogDateTime(data.dateInput, data.timeInput, now, previous);
    const messages = {
      dateFormat: () => t("glucose:errors.dateFormat"),
      futureYear: () => t("glucose:errors.futureYear"),
      invalidDate: () => t("glucose:errors.invalidDate"),
      invalidTime: () => t("glucose:errors.invalidTime"),
      invalidLocalTime: () => t("glucose:errors.invalidLocalTime"),
      futureMeasurement: () => t("glucose:errors.futureMeasurement"),
      oldMeasurement: () => t("glucose:errors.oldMeasurement")
    };
    if (errors.date) issue("dateInput", messages[errors.date]());
    if (errors.time) issue("timeInput", messages[errors.time]());
  });
}

export function validateNewGlucoseForm(draft: GlucoseFormDraft, now = new Date(), original?: Pick<GlucoseFormDraft, "dateInput" | "timeInput">) {
  return createNewGlucoseFormSchema(now, original).safeParse(draft);
}

export function getGlucoseFormErrors(result: ReturnType<typeof validateNewGlucoseForm>): GlucoseFormErrors {
  const errors: GlucoseFormErrors = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0] as keyof GlucoseFormDraft;
      if (!errors[field]) errors[field] = issue.message;
    }
  }
  return errors;
}
