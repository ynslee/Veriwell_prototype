import type { TrendsMeasurement } from "../features/trends/types";

/** Offline demonstration records; kept separate from patient data and UI. */
export function getMockTrendsMeasurements(now = new Date()): TrendsMeasurement[] {
  return [
    { daysAgo: 0, hour: 7, value: 26, unit: "mg/dL", context: "fasting" },
    { daysAgo: 0, hour: 13, value: 17.8, unit: "mmol/L", context: "after_meal" },
    { daysAgo: 0, hour: 8, value: 123, unit: "mg/dL", context: "before_meal" },
    { daysAgo: 0, hour: 7, value: 6.1, unit: "mmol/L", context: "fasting" },
    { daysAgo: 1, hour: 7, value: 126, unit: "mg/dL", context: "fasting" },
    { daysAgo: 1, hour: 13, value: 7.8, unit: "mmol/L", context: "after_meal" },
    { daysAgo: 2, hour: 8, value: 112, unit: "mg/dL", context: "before_meal" },
    { daysAgo: 3, hour: 7, value: 6.1, unit: "mmol/L", context: "fasting" },
    { daysAgo: 4, hour: 19, value: 145, unit: "mg/dL", context: "after_meal" },
    { daysAgo: 6, hour: 22, value: 118, unit: "mg/dL", context: "bedtime" },
    { daysAgo: 10, hour: 9, value: 108, unit: "mg/dL", context: "other" },
    { daysAgo: 20, hour: 16, value: 6.4, unit: "mmol/L", context: "exercise" },
    { daysAgo: 60, hour: 7, value: 120, unit: "mg/dL", context: "fasting" },
  ].map((entry, index) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - entry.daysAgo,
      entry.hour,
    );
    return {
      id: `trends-demo-${index}`,
      value: entry.value,
      unit: entry.unit as TrendsMeasurement["unit"],
      context: entry.context,
      measuredAt: date.toISOString(),
    };
  }).filter((entry) => new Date(entry.measuredAt).getTime() <= now.getTime());
}
