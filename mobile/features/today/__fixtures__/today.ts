import type { TodaySummary } from "../types";
import type { TodaySummaryDto } from "../schemas/todayApi";
export const todaySummary: TodaySummary = {
  date: "2026-11-09", timeZone: "Europe/Helsinki", asOf: "2026-11-09T12:00:00Z", dayStart: "2026-11-08T22:00:00Z", dayEnd: "2026-11-09T22:00:00Z",
  widgets: {
    readings_in_range: { status: "available", readingCount: 65, inRangeCount: 39, percent: "60", lowMgDl: "90", highMgDl: "126" },
    carbohydrate_intake: { completeness: "complete", mealCount: 1, missingMealCount: 0, totalGrams: "60", knownGrams: "60", dailyUpperLimitGrams: "200", percent: "30", estimated: false },
    activity: { status: "not_connected" }, insulin_intake: { status: "not_connected" }
  },
  recentLogs: [
    { kind: "glucose", id: "00000000-0000-4000-8000-000000000001", occurredAt: "2026-11-09T11:00:00Z", value: "108", unit: "mg/dL", context: "before_meal" },
    { kind: "meal", id: "00000000-0000-4000-8000-000000000002", occurredAt: "2026-11-09T10:00:00Z", name: "Rice bowl", mealType: "lunch", carbohydrateGrams: "60", knownCarbohydrateGrams: "60", completeness: "complete", estimated: false }
  ]
};
export const todayDto: TodaySummaryDto = {
  date: "2026-11-09", timezone: "Europe/Helsinki", as_of: "2026-11-09T12:00:00Z", day_start: "2026-11-08T22:00:00Z", day_end: "2026-11-09T22:00:00Z",
  widgets: {
    readings_in_range: { status: "available", reading_count: 65, in_range_count: 39, percent: "60", low_mg_dl: "90", high_mg_dl: "126" },
    carbohydrate_intake: { completeness: "complete", meal_count: 1, missing_meal_count: 0, total_grams: "60", known_grams: "60", daily_upper_limit_grams: "200", percent: "30", estimated: false },
    activity: { status: "not_connected" }, insulin_intake: { status: "not_connected" }
  },
  recent_logs: [
    { kind: "glucose", id: "00000000-0000-4000-8000-000000000001", occurred_at: "2026-11-09T11:00:00Z", value: "108", unit: "mg/dL", context: "before_meal" },
    { kind: "meal", id: "00000000-0000-4000-8000-000000000002", occurred_at: "2026-11-09T10:00:00Z", name: "Rice bowl", meal_type: "lunch", carbohydrate_grams: "60", known_carbohydrate_grams: "60", completeness: "complete", estimated: false }
  ]
};
