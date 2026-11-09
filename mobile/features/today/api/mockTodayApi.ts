import { mockGlucoseStore } from "../../../fixtures/mockGlucoseStore";
import { mockDailyCarbohydrateLimitGrams, mockTodayMeals } from "../../../fixtures/today";
import { localDayBounds, localDayKey } from "../../../utils/calendarDay";
import { todaySummarySchema } from "../schemas/todayApi";
import { TodayApiError, type TodayApi } from "./todayApi";

let dailyLimit: string | null = mockDailyCarbohydrateLimitGrams;
const percent = (value: number, total: number) => String(Number((value / total * 100).toFixed(8)));

/** No login, HTTP, secure storage or persistent user data is used by this adapter. */
export function createMockTodayApi(): TodayApi {
  return {
    async getSummary(filters, signal) {
      if (signal?.aborted) throw new TodayApiError("aborted");
      const now = new Date();
      const { day, start, end } = localDayBounds(now, filters.timeZone);
      const readings = mockGlucoseStore.entries.filter(row => new Date(row.measured_at) <= now && localDayKey(new Date(row.measured_at), filters.timeZone) === day);
      const inRange = readings.filter(row => row.value >= filters.lowMgDl && row.value <= filters.highMgDl).length;
      const meals = mockTodayMeals.map(meal => ({
        kind: "meal" as const, id: meal.id,
        occurred_at: new Date(start.getTime() + Math.floor((now.getTime() - start.getTime()) * meal.elapsedDayFraction)).toISOString(),
        name: meal.name, meal_type: meal.mealType, carbohydrate_grams: meal.carbohydrateGrams,
        known_carbohydrate_grams: meal.carbohydrateGrams, completeness: "complete" as const, estimated: true
      }));
      const logs = [...readings.map(row => ({ kind: "glucose" as const, id: row.id, occurred_at: row.measured_at, value: String(row.value), unit: "mg/dL" as const, context: row.context })), ...meals]
        .sort((a,b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at) || b.id.localeCompare(a.id)).slice(0,10);
      const carbs = mockTodayMeals.reduce((sum, meal) => sum + Number(meal.carbohydrateGrams), 0);
      return todaySummarySchema.parse({
        date: day, timezone: filters.timeZone, as_of: now.toISOString(), day_start: start.toISOString(), day_end: end.toISOString(),
        widgets: {
          readings_in_range: { status: "available", reading_count: readings.length, in_range_count: inRange, percent: readings.length ? percent(inRange, readings.length) : null, low_mg_dl: String(filters.lowMgDl), high_mg_dl: String(filters.highMgDl) },
          carbohydrate_intake: { completeness: "complete", meal_count: meals.length, missing_meal_count: 0, total_grams: String(carbs), known_grams: String(carbs), daily_upper_limit_grams: dailyLimit, percent: dailyLimit ? percent(carbs, Number(dailyLimit)) : null, estimated: true },
          activity: { status: "not_connected" }, insulin_intake: { status: "not_connected" }
        }, recent_logs: logs
      });
    },
    async getPreferences(signal) {
      if (signal?.aborted) throw new TodayApiError("aborted");
      return { daily_carbohydrate_limit_g: dailyLimit };
    },
    async setCarbohydrateLimit(grams) {
      if (grams !== null && (!/^(0|[1-9]\d{0,5})(\.\d{1,2})?$/.test(grams) || Number(grams) <= 0)) throw new TodayApiError("http",422);
      dailyLimit = grams === null ? null : String(Number(grams));
      return { daily_carbohydrate_limit_g: dailyLimit };
    }
  };
}
