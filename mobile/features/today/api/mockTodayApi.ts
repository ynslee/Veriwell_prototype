import { mockGlucoseStore } from "../../../fixtures/mockGlucoseStore";
import { mockMealStore } from "../../../fixtures/mockMealStore";
import { localDayBounds, localDayKey } from "../../../utils/calendarDay";
import { todaySummarySchema } from "../schemas/todayApi";
import { TodayApiError, type TodayApi } from "./todayApi";

const percent = (value: number, total: number) => String(Number((value / total * 100).toFixed(8)));

/** No login, HTTP, secure storage or persistent user data is used by this adapter. */
export function createMockTodayApi(accountId = "today-demo"): TodayApi {
  return {
    async getSummary(filters, signal) {
      if (signal?.aborted) throw new TodayApiError("aborted");
      const now = new Date();
      const { day, start, end } = localDayBounds(now, filters.timeZone);
      const readings = mockGlucoseStore.entries.filter(row => new Date(row.measured_at) <= now && localDayKey(new Date(row.measured_at), filters.timeZone) === day);
      const inRange = readings.filter(row => row.value >= filters.lowMgDl && row.value <= filters.highMgDl).length;
      const store = mockMealStore(accountId);
      const dayMeals = store.meals.filter(row => row.deletedAt === null && Date.parse(row.loggedAt) <= now.getTime() && localDayKey(new Date(row.loggedAt), filters.timeZone) === day);
      const meals = dayMeals.map(meal => {
        const carbs = meal.nutrition.nutrients.find(row => row.component.code === "CHOAVL");
        return { kind: "meal" as const, id: meal.id, occurred_at: meal.loggedAt, name: meal.name, meal_type: meal.mealType,
          carbohydrate_grams: carbs?.value ?? null, known_carbohydrate_grams: carbs?.knownSubtotal ?? "0", completeness: carbs?.completeness ?? "unavailable" as const, estimated: carbs?.estimated ?? false };
      });
      const logs = [...readings.map(row => ({ kind: "glucose" as const, id: row.id, occurred_at: row.measured_at, value: String(row.value), unit: "mg/dL" as const, context: row.context })), ...meals]
        .sort((a,b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at) || b.kind.localeCompare(a.kind) || b.id.localeCompare(a.id)).slice(0,10);
      const known = meals.reduce((sum, meal) => sum + Number(meal.known_carbohydrate_grams), 0);
      const missing = meals.filter(row => row.completeness !== "complete").length;
      const completeness = !missing ? "complete" : meals.some(row => row.completeness !== "unavailable") ? "partial" : "unavailable";
      const dailyLimit = store.dailyCarbohydrateLimitGrams;
      return todaySummarySchema.parse({
        date: day, timezone: filters.timeZone, as_of: now.toISOString(), day_start: start.toISOString(), day_end: end.toISOString(),
        widgets: {
          readings_in_range: { status: "available", reading_count: readings.length, in_range_count: inRange, percent: readings.length ? percent(inRange, readings.length) : null, low_mg_dl: String(filters.lowMgDl), high_mg_dl: String(filters.highMgDl) },
          carbohydrate_intake: { completeness, meal_count: meals.length, missing_meal_count: missing, total_grams: missing ? null : String(known), known_grams: String(known), daily_upper_limit_grams: dailyLimit, percent: !missing && dailyLimit ? percent(known, Number(dailyLimit)) : null, estimated: meals.some(row => row.estimated) },
          activity: { status: "not_connected" }, insulin_intake: { status: "not_connected" }
        }, recent_logs: logs
      });
    },
    async getPreferences(signal) {
      if (signal?.aborted) throw new TodayApiError("aborted");
      return { daily_carbohydrate_limit_g: mockMealStore(accountId).dailyCarbohydrateLimitGrams };
    },
    async setCarbohydrateLimit(grams) {
      if (grams !== null && (!/^(0|[1-9]\d{0,5})(\.\d{1,2})?$/.test(grams) || Number(grams) <= 0)) throw new TodayApiError("http",422);
      mockMealStore(accountId).dailyCarbohydrateLimitGrams = grams === null ? null : String(Number(grams));
      return { daily_carbohydrate_limit_g: mockMealStore(accountId).dailyCarbohydrateLimitGrams };
    }
  };
}
