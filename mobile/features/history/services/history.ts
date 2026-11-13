import { t } from "i18next";
import type { HistoryRecord, HistoryCategory, HistoryDateFilter, ReviewRecord } from "../types";
import type { Meal } from "../../meals";
import type { GlucoseMeasurement } from "../../glucose";
import { buildMeasuredAt, getMeasurementDateTimeInputs } from "../../../utils/date";

export const historyCategories: HistoryCategory[] = ["All", "Glucose", "Meals", "Meds", "Activity"];
export const historyDateOptions = ["Today", "Yesterday", "Last 7 days", "Last 30 days", "Custom range"] as const;

export const historyCategoryKeys = {
  All: "history:categories.allLabel", Glucose: "history:categories.glucoseLabel", Meals: "history:categories.mealsLabel", Meds: "history:categories.medicationsLabel", Activity: "history:categories.activityLabel"
} as const;
export const historyDateOptionKeys = {
  Today: "history:dates.todayLabel", Yesterday: "history:dates.yesterdayLabel", "Last 7 days": "history:dates.sevenDaysLabel", "Last 30 days": "history:dates.thirtyDaysLabel", "Custom range": "history:dates.customLabel"
} as const;

export function reviewRecords(measurements: GlucoseMeasurement[], meals: Meal[]): ReviewRecord[] {
  const records: ReviewRecord[] = [
    ...measurements.map(measurement => ({ id: measurement.id, measuredAt: measurement.measuredAt, category: "Glucose" as const, measurement })),
    ...meals.filter(meal => meal.deletedAt === null).map(meal => ({ id: meal.id, measuredAt: meal.loggedAt, category: "Meals" as const, meal }))
  ];
  const unique = new Map<string, ReviewRecord>();
  for (const record of records) {
    const key = `${record.category}:${record.id}`;
    if (!unique.has(key)) unique.set(key, record);
  }
  return [...unique.values()];
}

export function getHistoryDateBounds(filter: HistoryDateFilter, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  if (filter.kind === "Custom range") {
    const from = buildMeasuredAt(filter.start, "12:00");
    const to = buildMeasuredAt(filter.end, "12:00");
    if (!from || !to) return null;
    start.setTime(new Date(from).getTime());
    start.setHours(0, 0, 0, 0);
    end.setTime(new Date(to).getTime());
    end.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() + 1);
  } else if (filter.kind === "Yesterday") {
    end.setTime(start.getTime());
    start.setDate(start.getDate() - 1);
  } else if (filter.kind === "Last 7 days" || filter.kind === "Last 30 days") {
    start.setDate(start.getDate() - (filter.kind === "Last 7 days" ? 6 : 29));
  }
  return start < end ? { start: start.getTime(), end: end.getTime() } : null;
}

export function getHistoryGroups<T extends HistoryRecord>(measurements: T[], category: HistoryCategory, filter: HistoryDateFilter, now = new Date()) {
  const bounds = getHistoryDateBounds(filter, now);
  if (!bounds) return [];
  const records = measurements.filter((record) => {
    const time = new Date(record.measuredAt).getTime();
    return (category === "All" || record.category === category) && time >= bounds.start && time < bounds.end;
  }).sort((a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime() || b.category.localeCompare(a.category) || b.id.localeCompare(a.id));
  const groups: { date: string; label: string; records: T[] }[] = [];
  const today = getMeasurementDateTimeInputs(now.toISOString()).date;
  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getMeasurementDateTimeInputs(yesterdayDate.toISOString()).date;
  for (const measurement of records) {
    const date = getMeasurementDateTimeInputs(measurement.measuredAt).date;
    let group = groups[groups.length - 1];
    if (!group || group.date !== date) {
      group = { date, label: date === today ? t("common:dates.todayLabel") : date === yesterday ? t("common:dates.yesterdayLabel") : date, records: [] };
      groups.push(group);
    }
    group.records.push(measurement);
  }
  return groups;
}
