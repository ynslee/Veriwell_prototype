import { t } from "i18next";
import { localDayNumber } from "./trends";
import type { TrendsBounds, TrendsSummary } from "../types";

export function getComparisonWarning() {
  return t("trends:comparison.distributionExplanation");
}

/** Equal local-calendar-day periods can differ in elapsed hours across DST. */
export function getPreviousTrendsBounds(bounds: TrendsBounds): TrendsBounds {
  const start = new Date(bounds.start);
  start.setDate(start.getDate() - bounds.days);
  return { start: start.getTime(), end: bounds.start, days: bounds.days };
}

type ComparisonPeriod = Pick<TrendsSummary, "points" | "count" | "average" | "recordedDays">;

function distribution(summary: ComparisonPeriod, key: (point: TrendsSummary["points"][number]) => string) {
  const result = new Map<string, number>();
  for (const point of summary.points) result.set(key(point), (result.get(key(point)) ?? 0) + 1 / summary.count);
  return result;
}
function differs(a: Map<string, number>, b: Map<string, number>) {
  return [...new Set([...a.keys(), ...b.keys()])].some((key) => Math.abs((a.get(key) ?? 0) - (b.get(key) ?? 0)) > 0.2 + 1e-9);
}

/** Provisional descriptive UX levels; these do not establish clinical comparability. */
export function compareTrends(current: ComparisonPeriod, previous: ComparisonPeriod) {
  const available = current.count > 0 && previous.count > 0;
  const contextDiffers = available && differs(distribution(current, (p) => p.contextKey ?? "unspecified"), distribution(previous, (p) => p.contextKey ?? "unspecified"));
  // Six-hour local time buckets detect broad recording-time changes, not meal intervals.
  const timingDiffers = available && differs(distribution(current, (p) => String(Math.floor(new Date(p.timestamp).getHours() / 6))), distribution(previous, (p) => String(Math.floor(new Date(p.timestamp).getHours() / 6))));
  const level = !available ? 0 : Math.min(current.count, previous.count) < 3 ? 1
    : Math.min(current.count, previous.count) >= 5 && Math.min(current.recordedDays, previous.recordedDays) >= 3 && !contextDiffers ? 3 : 2;
  return {
    level, previous, contextDiffers, timingDiffers,
    warning: available && (current.count !== previous.count || contextDiffers || timingDiffers) ? getComparisonWarning() : null,
    difference: available ? current.average! - previous.average! : null,
    concentrated: available && Math.min(current.recordedDays, previous.recordedDays) < 2
  };
}

const primaryContexts = [
  { key: "fasting", labelKey: "glucose:contexts.fastingLabel" },
  { key: "before_meal", labelKey: "glucose:contexts.beforeMealLabel" },
  { key: "after_meal", labelKey: "glucose:contexts.afterMealLabel" },
  { key: "bedtime", labelKey: "glucose:contexts.bedtimeLabel" }
] as const;

function contextPeriod(summary: TrendsSummary, key: string): ComparisonPeriod {
  const points = summary.points.filter((point) => point.contextKey === key);
  let average = 0;
  points.forEach((point, index) => { average = average * (index / (index + 1)) + point.value / (index + 1); });
  return { points, count: points.length, average: points.length ? average : null,
    recordedDays: new Set(points.map((point) => localDayNumber(new Date(point.timestamp)))).size };
}

/** Qualify each context independently; overall counts never qualify an individual row. */
export function compareTrendsContexts(current: TrendsSummary, previous: TrendsSummary) {
  return primaryContexts.flatMap(({ key, labelKey }) => {
    const period = contextPeriod(current, key);
    const comparison = compareTrends(period, contextPeriod(previous, key));
    return period.count || comparison.previous.count ? [{ key, label: t(labelKey), current: period, ...comparison }] : [];
  });
}
