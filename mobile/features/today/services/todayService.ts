import { appConfig } from "../../../constants/appConfig";
import { createMockTodayApi } from "../api/mockTodayApi";
import { createTodayApi, type TodayApi, type TodayApiOptions } from "../api/todayApi";
import type { TodaySummary } from "../types";

export function createTodayService(api: TodayApi) {
  return {
    async getSummary(...args: Parameters<TodayApi["getSummary"]>): Promise<TodaySummary> {
      const dto = await api.getSummary(...args);
      const glucose = dto.widgets.readings_in_range, carbs = dto.widgets.carbohydrate_intake;
      return {
        date: dto.date, timeZone: dto.timezone, asOf: dto.as_of, dayStart: dto.day_start, dayEnd: dto.day_end,
        widgets: {
          readings_in_range: { status: glucose.status, readingCount: glucose.reading_count, inRangeCount: glucose.in_range_count, percent: glucose.percent, lowMgDl: glucose.low_mg_dl, highMgDl: glucose.high_mg_dl },
          carbohydrate_intake: { completeness: carbs.completeness, mealCount: carbs.meal_count, missingMealCount: carbs.missing_meal_count, totalGrams: carbs.total_grams, knownGrams: carbs.known_grams, dailyUpperLimitGrams: carbs.daily_upper_limit_grams, percent: carbs.percent, estimated: carbs.estimated },
          activity: dto.widgets.activity, insulin_intake: dto.widgets.insulin_intake
        },
        recentLogs: dto.recent_logs.map(row => row.kind === "glucose"
          ? { kind: row.kind, id: row.id, occurredAt: row.occurred_at, value: row.value, unit: row.unit, context: row.context }
          : { kind: row.kind, id: row.id, occurredAt: row.occurred_at, name: row.name, mealType: row.meal_type, carbohydrateGrams: row.carbohydrate_grams, knownCarbohydrateGrams: row.known_carbohydrate_grams, completeness: row.completeness, estimated: row.estimated })
      };
    },
    async getPreferences(signal?: AbortSignal) { return { dailyCarbohydrateLimitGrams: (await api.getPreferences(signal)).daily_carbohydrate_limit_g }; },
    async setCarbohydrateLimit(grams: string | null) { return { dailyCarbohydrateLimitGrams: (await api.setCarbohydrateLimit(grams)).daily_carbohydrate_limit_g }; }
  };
}
export function createTodayBackendLease(options: TodayApiOptions, factory: (options: TodayApiOptions) => TodayApi = createTodayApi) {
  let active = false;
  let generation = 0;
  const guarded = async (callback: () => Promise<string | null>) => {
    const started = generation;
    if (!active) return null;
    const token = await callback();
    return active && started === generation ? token : null;
  };
  return {
    service: createTodayService(factory({ ...options,
      getAccessToken: () => guarded(options.getAccessToken),
      refreshAccessToken: options.refreshAccessToken ? () => guarded(options.refreshAccessToken!) : undefined })),
    activate: () => { active = true; },
    deactivate: () => { active = false; generation++; }
  };
}

/** Select the runnable demo before constructing a real authenticated transport. */
export const createAppTodayBackendLease = (options: TodayApiOptions, accountId?: string) => createTodayBackendLease(options, appConfig.useMocks ? () => createMockTodayApi(accountId) : createTodayApi);
