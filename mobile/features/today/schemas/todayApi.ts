import { z } from "zod";

const decimal = z.string().regex(/^(0|[1-9]\d*)(\.\d{1,8})?$/);
const instant = z.string().datetime({ offset: true });
const count = z.number().int().nonnegative();
const completeness = z.enum(["complete", "partial", "unavailable"]);
export const todayPreferencesSchema = z.object({ daily_carbohydrate_limit_g: decimal.nullable() });
const baseLog = { id: z.uuid(), occurred_at: instant };
export const todayLogSchema = z.discriminatedUnion("kind", [
  z.object({ ...baseLog, kind: z.literal("glucose"), value: decimal, unit: z.literal("mg/dL"), context: z.enum(["fasting", "before_meal", "after_meal", "bedtime", "exercise", "other"]) }),
  z.object({ ...baseLog, kind: z.literal("meal"), name: z.string(), meal_type: z.enum(["breakfast", "lunch", "dinner", "snack", "other"]), carbohydrate_grams: decimal.nullable(), known_carbohydrate_grams: decimal, completeness, estimated: z.boolean() })
]);
export const todaySummarySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), timezone: z.string().min(1), as_of: instant, day_start: instant, day_end: instant,
  widgets: z.object({
    readings_in_range: z.object({ status: z.enum(["available", "target_unset"]), reading_count: count, in_range_count: count.nullable(), percent: decimal.nullable(), low_mg_dl: decimal.nullable(), high_mg_dl: decimal.nullable() }),
    carbohydrate_intake: z.object({ completeness, meal_count: count, missing_meal_count: count, total_grams: decimal.nullable(), known_grams: decimal, daily_upper_limit_grams: decimal.nullable(), percent: decimal.nullable(), estimated: z.boolean() }),
    activity: z.object({ status: z.literal("not_connected") }),
    insulin_intake: z.object({ status: z.literal("not_connected") })
  }),
  recent_logs: z.array(todayLogSchema).max(50)
});
export type TodaySummaryDto = z.infer<typeof todaySummarySchema>;
export type TodayPreferencesDto = z.infer<typeof todayPreferencesSchema>;
