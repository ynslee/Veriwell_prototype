import { z } from "zod";

import type { GlucoseContext, GlucoseFormDraft, GlucoseFormErrors } from "../types";
import { buildMeasuredAt, getMeasurementDateTimeInputs } from "../../../utils/date";
import { convertGlucose, glucoseContextLabels, parseGlucoseValue } from "../services/glucose";

/** Validate local form inputs together so Save can report every invalid field. */
export function createNewGlucoseFormSchema(now = new Date()) {
  return z.object({
    valueInput: z.string(),
    unit: z.enum(["mg/dL", "mmol/L"]),
    context: z.enum(Object.keys(glucoseContextLabels) as [GlucoseContext, ...GlucoseContext[]]).nullable(),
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
      issue("valueInput", "Enter a finite glucose value greater than zero.");
    } else if (data.unit === "mg/dL" && !/^\d+$/.test(input)) {
      issue("valueInput", "Use only number for mg/dL");
    } else if (data.unit === "mmol/L" && /[^\d.,]/.test(input)) {
      issue("valueInput", "Use only number or . for mmol/L");
    } else if (data.unit === "mmol/L" && !/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(input)) {
      issue("valueInput", "Not a valid format");
    } else if (Number(input.replace(",", ".")) === 0) {
      issue("valueInput", `${data.unit} value needs to be greater than 0`);
    } else if (value === null || !Number.isFinite(convertGlucose(value, data.unit, data.unit === "mg/dL" ? "mmol/L" : "mg/dL"))) {
      issue("valueInput", "Enter a finite glucose value greater than zero.");
    } else if (data.unit === "mmol/L" && !/^(?:\d+(?:[.,]\d)?|[.,]\d)$/.test(input)) {
      issue("valueInput", "Use no more than one decimal place for mmol/L.");
    }
    if (!data.context) issue("context", "Choose a glucose context.");

    const date = data.dateInput.trim();
    let validDate = false;
    if (!/^\d{2}-\d{2}-\d{4}$/.test(date)) {
      issue("dateInput", "Enter the date as DD-MM-YYYY (day-month-year).");
    } else if (Number(date.slice(6)) > now.getFullYear()) {
      issue("dateInput", "The year cannot be later than the current year.");
    } else if (!buildMeasuredAt(date, "12:00")) {
      issue("dateInput", "Enter a real calendar date with a valid month and day.");
    } else {
      validDate = true;
    }

    const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(data.timeInput.trim());
    if (!validTime) issue("timeInput", "Enter the time as HH:MM using the 24-hour clock.");
    if (validDate && validTime) {
      const measuredAt = buildMeasuredAt(date, data.timeInput);
      if (!measuredAt) {
        issue("timeInput", "Enter a valid local time for this date.");
      } else if (new Date(measuredAt).getTime() > now.getTime()) {
        const today = getMeasurementDateTimeInputs(now.toISOString()).date;
        issue(date === today ? "timeInput" : "dateInput", "Measurement time cannot be in the future.");
      }
    }
  });
}

export function validateNewGlucoseForm(draft: GlucoseFormDraft, now = new Date()) {
  return createNewGlucoseFormSchema(now).safeParse(draft);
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
