export type TodayWidgetId = "readings_in_range" | "activity" | "insulin_intake" | "carbohydrate_intake";
export interface TodayGlucoseLog { kind: "glucose"; id: string; occurredAt: string; value: string; unit: "mg/dL" | "mmol/L"; context: "fasting" | "before_meal" | "after_meal" | "bedtime" | "exercise" | "other" | "random" | "before_sleep" }
export interface TodayMealLog { kind: "meal"; id: string; occurredAt: string; name: string; mealType: string; carbohydrateGrams: string | null; knownCarbohydrateGrams: string; completeness: "complete" | "partial" | "unavailable"; estimated: boolean }
export type TodayLog = TodayGlucoseLog | TodayMealLog;
export interface TodaySummary {
  date: string; timeZone: string; asOf: string; dayStart: string; dayEnd: string;
  widgets: {
    readings_in_range: { status: "available" | "target_unset"; readingCount: number; inRangeCount: number | null; percent: string | null; lowMgDl: string | null; highMgDl: string | null };
    carbohydrate_intake: { completeness: "complete" | "partial" | "unavailable"; mealCount: number; missingMealCount: number; totalGrams: string | null; knownGrams: string; dailyUpperLimitGrams: string | null; percent: string | null; estimated: boolean };
    activity: { status: "not_connected" };
    insulin_intake: { status: "not_connected" };
  };
  recentLogs: TodayLog[];
}
