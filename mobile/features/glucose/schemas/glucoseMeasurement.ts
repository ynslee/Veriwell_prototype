import { t } from "i18next";
import { z } from "zod";

import type { NewGlucoseMeasurement } from "../types";
import { convertGlucose } from "../services/glucoseConversion";

/** Validates prepared records; form-specific input precision is checked separately. */
export function createGlucoseMeasurementSchema(now = new Date()) {
  const valueMessage = t("glucose:errors.positiveValue");
  const tagsMessage = t("glucose:errors.invalidTags");
  return z.object({
    unit: z.enum(["mmol/L", "mg/dL"], { error: t("glucose:errors.invalidUnit") }),
    value: z.number({ error: valueMessage }).positive({ error: valueMessage }),
    context: z.enum(["before_meal", "after_meal", "bedtime", "exercise", "other", "random", "fasting", "before_sleep"], { error: t("glucose:errors.requiredContext") }),
    trend: z.enum(["soaring_high", "relatively_high", "about_same", "relatively_low", "soaring_down"], { error: t("glucose:errors.invalidTrend") }).optional(),
    trendSource: z.enum(["server", "user"], { error: t("glucose:errors.invalidTrendSource") }).optional(),
    tags: z.array(z.string({ error: tagsMessage }), { error: tagsMessage }).optional(),
    source: z.enum(["manual", "device"], { error: t("glucose:errors.invalidSource") }),
    measuredAt: z.string({ error: t("glucose:errors.invalidTimestamp") }).superRefine((value, ctx) => {
      const timestamp = new Date(value).getTime();
      if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().replace(".000Z", "Z") !== value.replace(".000Z", "Z")) {
        ctx.addIssue({ code: "custom", message: t("glucose:errors.invalidTimestamp") });
      } else if (timestamp > now.getTime()) {
        ctx.addIssue({ code: "custom", message: t("glucose:errors.futureMeasurement") });
      }
    }),
    note: z.string({ error: t("glucose:errors.invalidNote") }).optional()
  }).superRefine((input, ctx) => {
    const convertedValues = [input.value, convertGlucose(input.value, input.unit, input.unit === "mg/dL" ? "mmol/L" : "mg/dL")];
    if (convertedValues.some((value) => !Number.isFinite(value) || value <= 0)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: valueMessage });
    }
  }) satisfies z.ZodType<NewGlucoseMeasurement>;
}
