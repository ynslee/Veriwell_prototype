import { t } from "i18next";
import { z } from "zod";

export const glucoseUnitSchema = z.enum(["mg/dL", "mmol/L"]);

export const glucoseContextSchema = z.enum([
  "fasting",
  "before_meal",
  "after_meal",
  "bedtime",
  "exercise",
  "other"
]);

const glucoseInputValueSchema = z.number()
  .finite()
  .min(0.01)
  .max(9999.99)
  .refine((value) => {
    const fractionalPart = String(value).split(".")[1];
    return fractionalPart === undefined || fractionalPart.length <= 2;
  }, { error: () => t("glucose:errors.fractionalPrecision") });

export const glucoseEntryCreateRequestSchema = z.object({
  value: glucoseInputValueSchema,
  unit: glucoseUnitSchema,
  measured_at: z.string().datetime({ offset: true }),
  context: glucoseContextSchema,
  note: z.string().nullable().optional(),
  source: z.literal("manual").optional(),
  tag_ids: z.array(z.string().uuid()).optional()
}).strict().superRefine((entry, context) => {
  if (entry.unit === "mmol/L" && entry.value * 18 > 9999.99) {
    context.addIssue({
      code: "custom",
      path: ["value"],
      message: t("glucose:errors.conversionRange")
    });
  }
});

export const glucoseEntryResponseSchema = z.object({
  id: z.string().uuid(),
  value: z.number().finite().positive().max(99999.999),
  unit: z.literal("mg/dL"),
  measured_at: z.string().datetime(),
  context: glucoseContextSchema,
  note: z.string().nullable(),
  source: z.enum(["manual", "device"]),
  tag_ids: z.array(z.string().uuid()),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

export const glucoseApiErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown()
  })
});

export const glucoseTagResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  archived_at: z.string().datetime().nullable(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

export const glucoseTagPageSchema = z.object({
  items: z.array(glucoseTagResponseSchema.extend({
    usage_count: z.number().int().nonnegative(),
    recent_usage_count: z.number().int().nonnegative()
  })),
  next_cursor: z.string().min(1).nullable()
});

export const glucoseEntryPageSchema = z.object({
  items: z.array(glucoseEntryResponseSchema),
  next_cursor: z.string().min(1).nullable()
});

export type GlucoseEntryCreateRequest = z.infer<typeof glucoseEntryCreateRequestSchema>;
export type GlucoseEntryResponse = z.infer<typeof glucoseEntryResponseSchema>;
export type GlucoseApiErrorEnvelope = z.infer<typeof glucoseApiErrorEnvelopeSchema>;
export type GlucoseTagResponse = z.infer<typeof glucoseTagResponseSchema>;
export type GlucoseEntryPage = z.infer<typeof glucoseEntryPageSchema>;
export type GlucoseTagPage = z.infer<typeof glucoseTagPageSchema>;
