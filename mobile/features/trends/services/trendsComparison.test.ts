import { getComparisonInfo, getContextComparisonInfo } from "./trendsComparisonPresentation";
import { compareTrends, compareTrendsContexts, getComparisonWarning, getPreviousTrendsBounds } from "./trendsComparison";
import { getTrendsBounds, summarizeTrends } from "./trends";
import type { TrendsHelpers, TrendsMeasurement } from "../types";

const helpers: TrendsHelpers = {
  convertGlucose: (v, from, to) => from === to ? v : to === "mg/dL" ? v * 18 : v / 18,
  formatGlucose: (v) => String(v),
  glucoseContextLabels: { fasting: "Fasting", before_meal: "Before meal", after_meal: "After meal", bedtime: "Bedtime", exercise: "Exercise", other: "Other", before_sleep: "Before sleep" }
};
const bounds = getTrendsBounds({ kind: "Last 7 days" }, new Date(2026, 9, 26))!;
const previousBounds = getPreviousTrendsBounds(bounds);
function records(count: number, previous = false, days = 3, context: string | null = "fasting", hour = 8): TrendsMeasurement[] {
  const start = new Date(previous ? previousBounds.start : bounds.start);
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(start); date.setDate(date.getDate() + i % days); date.setHours(hour);
    return { id: `${previous}-${i}`, value: previous ? 144 : 126, unit: "mg/dL", measuredAt: date.toISOString(), context };
  });
}
const summary = (data: TrendsMeasurement[], previous = false) => summarizeTrends(data, "mg/dL", previous ? previousBounds : bounds, helpers);
const comparison = (n: number, m: number, days = 3) => compareTrends(summary(records(n, false, days)), summary(records(m, true, days), true));

it.each(["Last 7 days", "Last 14 days", "Last 30 days", "Last 90 days"] as const)("uses adjacent equal calendar-day periods for %s across DST", (kind) => {
  const current = getTrendsBounds({ kind }, new Date(2026, 9, 26))!;
  const previous = getPreviousTrendsBounds(current);
  expect(previous.end).toBe(current.start);
  expect(previous.days).toBe(current.days);
  const expected = new Date(current.start); expected.setDate(expected.getDate() - current.days);
  expect(previous.start).toBe(expected.getTime());
});
it("uses inclusive custom days without counting boundary readings twice", () => {
  const current = getTrendsBounds({ kind: "Custom range", start: "25-10-2026", end: "26-10-2026" })!;
  const previous = getPreviousTrendsBounds(current);
  expect(previous.days).toBe(2);
  const data = [previous.start, current.start - 1, current.start, current.end - 1, current.end].map((time, i) => ({ id: String(i), value: 100, unit: "mg/dL" as const, measuredAt: new Date(time).toISOString() }));
  expect(summarizeTrends(data, "mg/dL", previous, helpers).points.map((p) => p.id)).toEqual(["0", "1"]);
  expect(summarizeTrends(data, "mg/dL", current, helpers).points.map((p) => p.id)).toEqual(["2", "3"]);
});
it("handles missing data, sparse data, preliminary data and informative comparisons", () => {
  expect(comparison(0, 5)).toMatchObject({ level: 0, difference: null });
  expect(comparison(5, 0)).toMatchObject({ level: 0, difference: null });
  expect(comparison(1, 5).level).toBe(1);
  expect(comparison(5, 2).level).toBe(1);
  expect(comparison(3, 3).level).toBe(2);
  expect(comparison(5, 5, 1)).toMatchObject({ level: 2, concentrated: true });
  expect(comparison(5, 5)).toMatchObject({ level: 3, warning: null });
  expect(comparison(5, 5).difference).toBeCloseTo(-18);
  expect(comparison(6, 5)).toMatchObject({ level: 3, warning: getComparisonWarning() });
});
it("detects context and timing shifts with equal counts", () => {
  const previous = summary(records(5, true), true);
  expect(compareTrends(summary(records(5, false, 3, "after_meal")), previous)).toMatchObject({ level: 2, contextDiffers: true, warning: getComparisonWarning() });
  expect(compareTrends(summary(records(5, false, 3, "fasting", 20)), previous)).toMatchObject({ timingDiffers: true, warning: getComparisonWarning() });
});
it("uses a strict 20 percentage-point context threshold, including unspecified contexts", () => {
  const previous = summary(records(5, true, 3, null), true);
  const data = records(5, false, 3, null);
  data[0].context = "exercise";
  expect(compareTrends(summary(data), previous).contextDiffers).toBe(false);
  data[1].context = "exercise";
  expect(compareTrends(summary(data), previous).contextDiffers).toBe(true);
});
it("keeps hidden contexts in the overall weighted average and shows only populated primary rows", () => {
  const data = records(7);
  data.forEach((p, i) => { p.context = ["bedtime", "after_meal", "before_meal", "fasting", "exercise", "before_sleep", null][i]; p.value = i < 4 ? 100 : 240; });
  const result = summary(data);
  expect(result.average).toBeCloseTo(160);
  expect(result.contexts.map((row) => row.label)).toEqual(["Fasting", "Before meal", "After meal", "Bedtime"]);
  expect(result.contexts.every((row) => row.count === 1 && row.average === 100)).toBe(true);
  expect(summary(records(2, false, 1, "other")).contexts).toEqual([]);
});

it("qualifies the four contexts independently of total period counts", () => {
  const current = [
    ...records(7, false, 6, "fasting"), ...records(8, false, 5, "before_meal"),
    ...records(5, false, 4, "after_meal"), ...records(3, false, 3, "bedtime"),
    ...records(20, false, 7, "other")
  ];
  const previous = [
    ...records(6, true, 5, "fasting"), ...records(2, true, 2, "before_meal"),
    ...records(4, true, 3, "after_meal"), ...records(20, true, 7, "other")
  ];
  const rows = compareTrendsContexts(summary(current), summary(previous, true));
  expect(rows.map((row) => [row.key, row.level, row.current.count, row.previous.count, row.current.recordedDays, row.previous.recordedDays])).toEqual([
    ["fasting", 3, 7, 6, 6, 5], ["before_meal", 1, 8, 2, 5, 2],
    ["after_meal", 2, 5, 4, 4, 3], ["bedtime", 0, 3, 0, 3, 0]
  ]);
  expect(rows[0].difference).toBeCloseTo(-18);
  expect(rows[0].warning).toBe(getComparisonWarning());
  expect(rows[3].difference).toBeNull();
});
it("keeps five readings on one or two days preliminary within a context", () => {
  for (const days of [1, 2]) {
    const [row] = compareTrendsContexts(summary(records(5, false, days)), summary(records(5, true, 3), true));
    expect(row.level).toBe(2);
    expect(row.concentrated).toBe(days === 1);
  }
});
it("retains previous-only contexts and omits contexts missing from both periods", () => {
  const rows = compareTrendsContexts(summary([]), summary(records(2, true, 2, "bedtime"), true));
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ key: "bedtime", level: 0, current: { count: 0, average: null }, previous: { count: 2, average: 144 }, difference: null });
  expect(compareTrendsContexts(summary([]), summary([], true))).toEqual([]);
});
it("compares context averages in the selected unit without modifying source records", () => {
  const data = [...records(5), ...records(5, true)];
  const original = JSON.stringify(data);
  const rows = compareTrendsContexts(summarizeTrends(data, "mmol/L", bounds, helpers), summarizeTrends(data, "mmol/L", previousBounds, helpers));
  expect(rows[0].current.average).toBeCloseTo(7);
  expect(rows[0].previous.average).toBeCloseTo(8);
  expect(rows[0].difference).toBeCloseTo(-1);
  expect(JSON.stringify(data)).toBe(original);
});

it("uses compact status copy without changing comparison qualification", () => {
  const row = (currentCount: number, previousCount: number, hour = 8) => compareTrendsContexts(summary(records(currentCount, false, 3, "fasting", hour)), summary(records(previousCount, true), true))[0];
  expect(getContextComparisonInfo(row(5, 5))).toBeNull();
  expect(getContextComparisonInfo(row(5, 0))?.label).toBe("Limited comparison");
  expect(getContextComparisonInfo(row(0, 5))?.label).toBe("Limited comparison");
  expect(getContextComparisonInfo(row(2, 5))?.label).toBe("Limited comparison");
  expect(getContextComparisonInfo(row(3, 4))?.label).toBe("Limited comparison");
  const informative = row(6, 5, 20);
  expect(informative.level).toBe(3);
  const info = getContextComparisonInfo(informative)!;
  expect(info.label).toBe("Limited comparison");
  expect(info.explanation).toBe("The number or timing of readings differs between periods, so the averages may not be directly comparable.");
});

it.each([
  [0, 0, 1, "No previous-period readings are available."],
  [5, 0, 3, "No previous-period readings are available."],
  [0, 5, 3, "No current-period readings are available."],
  [1, 2, 1, "One or both periods have too few readings for a meaningful comparison."],
  [6, 1, 1, "The previous period has only one reading, so there isn't enough data for a meaningful comparison."],
  [6, 2, 1, "The previous period has only two readings, so there isn't enough data for a meaningful comparison."],
  [1, 6, 1, "The current period has only one reading, so there isn't enough data for a meaningful comparison."],
  [2, 6, 1, "The current period has only two readings, so there isn't enough data for a meaningful comparison."],
  [5, 6, 2, "Readings were recorded across too few days to assess a consistent pattern."],
  [5, 6, 3, "The number or timing of readings differs between periods, so the averages may not be directly comparable."]
] as const)("selects one shared reason for %s vs %s readings across %s days", (n, m, days, expected) => {
  // Timing also differs: earlier priorities must still suppress that warning.
  const current = summary(records(n, false, days, "fasting", 20));
  const previous = summary(records(m, true, days), true);
  const comparison = compareTrends(current, previous);
  const info = getComparisonInfo(current, comparison);
  expect(info).toEqual({ label: "Limited comparison", explanation: expected });
  const row = compareTrendsContexts(current, previous)[0];
  if (row) expect(getContextComparisonInfo(row)).toEqual(info);
});
it("uses the preliminary fallback only after all higher-priority reasons are ruled out", () => {
  const current = summary(records(3));
  const previous = summary(records(3, true), true);
  expect(getComparisonInfo(current, compareTrends(current, previous))?.explanation).toBe("Limited data may affect this comparison.");
});
