import { z } from "zod";

import type { NewGlucoseMeasurement } from "../types";
import { convertGlucose } from "../services/glucoseConversion";

/** Validates prepared records; form-specific input precision is checked separately. */
export function createGlucoseMeasurementSchema(now = new Date()) {
  const valueMessage = "Enter a finite glucose value greater than zero.";
  const tagsMessage = "Tags must contain text labels.";
  return z.object({
    unit: z.enum(["mmol/L", "mg/dL"], { error: "Choose a supported glucose unit." }),
    value: z.number({ error: valueMessage }).positive({ error: valueMessage }),
    context: z.enum(["before_meal", "after_meal", "bedtime", "exercise", "other", "random", "fasting", "before_sleep"], { error: "Choose a glucose context." }),
    trend: z.enum(["soaring_high", "relatively_high", "about_same", "relatively_low", "soaring_down"], { error: "Choose a valid trend." }).optional(),
    trendSource: z.enum(["server", "user"], { error: "Choose a valid trend source." }).optional(),
    tags: z.array(z.string({ error: tagsMessage }), { error: tagsMessage }).optional(),
    source: z.enum(["manual", "device"], { error: "Choose a valid measurement source." }),
    measuredAt: z.string({ error: "Enter a valid UTC measurement timestamp." }).superRefine((value, ctx) => {
      const timestamp = new Date(value).getTime();
      if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().replace(".000Z", "Z") !== value.replace(".000Z", "Z")) {
        ctx.addIssue({ code: "custom", message: "Enter a valid UTC measurement timestamp." });
      } else if (timestamp > now.getTime()) {
        ctx.addIssue({ code: "custom", message: "Measurement time cannot be in the future." });
      }
    }),
    note: z.string({ error: "Enter a text note." }).optional()
  }).superRefine((input, ctx) => {
    const convertedValues = [input.value, convertGlucose(input.value, input.unit, input.unit === "mg/dL" ? "mmol/L" : "mg/dL")];
    if (convertedValues.some((value) => !Number.isFinite(value) || value <= 0)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: valueMessage });
    }
  }) satisfies z.ZodType<NewGlucoseMeasurement>;
}
