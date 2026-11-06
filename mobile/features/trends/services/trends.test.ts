import { findScatterPointAt, getScatterLayout, getScatterTooltipPosition, getTrendsBounds, summarizeTrends, getTrendsDemoMeasurements } from "./trends";
import { formatDateTime, formatTime } from "../../../utils/time";
import type { TrendsHelpers, TrendsMeasurement, TrendsRange } from "../types";

const now = new Date(2026, 9, 19, 12);
const helpers: TrendsHelpers = {
  convertGlucose: (value, from, to) => from === to ? value : to === "mg/dL" ? value * 18 : value / 18,
  formatGlucose: (value, unit) => unit === "mg/dL" ? String(Math.round(value)) : value.toFixed(1),
  glucoseContextLabels: { fasting: "Fasting", before_meal: "Before meal", after_meal: "After meal", other: "Other" }
};
const record = (id: string, daysAgo: number, value = 108, context?: string): TrendsMeasurement => {
  const date = new Date(2026, 9, 19 - daysAgo, 12);
  return { id, value, unit: "mg/dL", measuredAt: date.toISOString(), context };
};
const summarize = (records: TrendsMeasurement[], range: TrendsRange = { kind: "Last 7 days" }, unit: "mg/dL" | "mmol/L" = "mg/dL") => summarizeTrends(records, unit, getTrendsBounds(range, now), helpers);

describe("Trends local calculations", () => {
  it.each([0, 7, 8, 13, 23])("provides valid offline demo readings at %s:00 in both units without touching network transport", (hour) => {
    jest.useFakeTimers({ now: new Date(2026, 9, 19, hour) });
    const originalFetch = globalThis.fetch;
    const network = jest.fn(() => { throw new Error("Trends must remain offline"); });
    globalThis.fetch = network;
    try {
      const records = getTrendsDemoMeasurements();
      expect(new Set(records.map((reading) => reading.unit)).size).toBe(2);
      const summary = summarizeTrends(records, "mg/dL", getTrendsBounds({ kind: "Last 90 days" }), helpers);
      expect(summary.count).toBe(records.length);
      expect(summary.points.every((point) => point.timestamp <= Date.now())).toBe(true);
      expect(network).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
      jest.useRealTimers();
    }
  });
  it.each([["Last 7 days", 7], ["Last 14 days", 14], ["Last 30 days", 30], ["Last 90 days", 90]] as const)("filters %s including today and excluding the next and previous boundary days", (kind, days) => {
    const start = record("first", days - 1); start.measuredAt = new Date(2026, 9, 19 - days + 1).toISOString();
    const last = record("last", 0); last.measuredAt = new Date(2026, 9, 19, 23, 59, 59, 999).toISOString();
    const data = summarize([record("old", days), record("tomorrow", -1), start, last], { kind });
    expect(data.points.map((point) => point.id)).toEqual(["first", "last"]);
    expect(data.days).toBe(days);
  });
  it("includes both custom dates, counts calendar days across months, and rejects invalid bounds", () => {
    const range: TrendsRange = { kind: "Custom range", start: "30-09-2026", end: "02-10-2026" };
    expect(summarize([record("start", 19), record("end", 17), record("outside", 16)], range).count).toBe(2);
    expect(getTrendsBounds(range, now)?.days).toBe(3);
    expect(getTrendsBounds({ kind: "Custom range", start: "bad", end: "02-10-2026" }, now)).toBeNull();
    expect(getTrendsBounds({ kind: "Custom range", start: "03-10-2026", end: "02-10-2026" }, now)).toBeNull();
  });
  it("normalizes mixed units before calculating statistics without changing the originals", () => {
    const inputs = [record("a", 0, 108, "fasting"), { ...record("b", 1, 8, "fasting"), unit: "mmol/L" as const }];
    const before = JSON.stringify(inputs);
    const result = summarize(inputs);
    expect(result).toMatchObject({ average: 126, minimum: 108, maximum: 144, count: 2, recordedDays: 2 });
    expect(result.contexts.find((row) => row.label === "Fasting")).toMatchObject({ average: 126, count: 2 });
    expect(summarize(inputs, { kind: "Last 7 days" }, "mmol/L")).toMatchObject({ average: 7, minimum: 6, maximum: 8 });
    expect(JSON.stringify(inputs)).toBe(before);
  });
  it("shows only populated primary contexts and retains all readings in the overall average", () => {
    const data = summarize([record("a", 0, 100, "fasting"), record("b", 0, 200, "after_meal"), record("c", 0, 300), record("d", 0, 300, "unknown")]);
    expect(data.count).toBe(4); expect(data.recordedDays).toBe(1);
    expect(data.contexts.find((row) => row.label === "Fasting")?.average).toBe(100);
    expect(data.average).toBe(225);
    expect(data.contexts.find((row) => row.label === "After meal")?.average).toBe(200);
    expect(data.contexts.find((row) => row.label === "Before meal")).toBeUndefined();
    expect(data.contexts.reduce((count, row) => count + row.count, 0)).toBe(2);
  });
  it("excludes invalid numeric values, dates, units, and conversion overflow", () => {
    const data = [0, -1, NaN, Infinity].map((value, i) => record(String(i), 0, value));
    data.push({ ...record("date", 0), measuredAt: "bad" }, { ...record("unit", 0), unit: "unknown" as never }, { ...record("overflow", 0, Number.MAX_VALUE), unit: "mmol/L" });
    expect(summarize(data)).toMatchObject({ average: null, minimum: null, maximum: null, count: 0, recordedDays: 0 });
  });
  it("handles empty data, a single reading, duplicate timestamps, and unchanged precision", () => {
    expect(summarize([])).toMatchObject({ average: null, minimum: null, maximum: null, count: 0, days: 7 });
    const single = record("one", 0, 112.123);
    expect(summarize([single])).toMatchObject({ average: 112.123, minimum: 112.123, maximum: 112.123, count: 1 });
    const duplicates = summarize([single, { ...single, id: "two" }]);
    expect(duplicates.count).toBe(2); expect(duplicates.recordedDays).toBe(1);
    expect(duplicates.points[0].timestamp).toBe(duplicates.points[1].timestamp);
    expect(duplicates.points[0].value).toBe(112.123);
  });
  it("calculates daily recording averages over the entire selected range", () => {
    expect(summarize([record("a", 0), record("b", 0)]).measurementsPerDay).toBe(2 / 7);
    expect(summarize([]).measurementsPerDay).toBe(0);
    expect(summarizeTrends([], "mg/dL", null, helpers).measurementsPerDay).toBeNull();
  });
  it.each([new Date(2026, 0, 2), new Date(2026, 2, 30), new Date(2026, 9, 26)])("counts calendar days across year and DST changes: %s", (date) => {
    const bounds = getTrendsBounds({ kind: "Last 7 days" }, date)!;
    expect(bounds.days).toBe(7);
    expect(bounds.start).toBe(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 6).getTime());
    expect(bounds.end).toBe(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime());
  });
  it("handles leap-year custom dates", () => {
    expect(getTrendsBounds({ kind: "Custom range", start: "28-02-2024", end: "01-03-2024" }, now)?.days).toBe(3);
  });
  it("rejects calendar-rollover timestamps instead of normalizing them into March", () => {
    expect(summarize([{ ...record("bad", 0), measuredAt: "2026-02-30T12:00:00Z" }], { kind: "Custom range", start: "01-03-2026", end: "05-03-2026" }).count).toBe(0);
  });
  it("positions scatter points by actual time and keeps valid outliers within bounds", () => {
    const records = [record("a", 6, 10), record("b", 5, 100), record("c", 0, 1000)];
    const summary = summarize(records);
    const layout = getScatterLayout(summary.points, getTrendsBounds({ kind: "Last 7 days" }, now)!, 360);
    const [a, b, c] = layout.points;
    expect((c.x - b.x) / (b.x - a.x)).toBeCloseTo(5);
    for (const point of layout.points) {
      expect(point.y).toBeGreaterThan(layout.top); expect(point.y).toBeLessThan(layout.bottom);
      expect(point.x).toBeGreaterThanOrEqual(layout.left); expect(point.x).toBeLessThan(layout.right);
    }
    const single = getScatterLayout(summarize([records[0]]).points, getTrendsBounds({ kind: "Last 7 days" }, now)!, 280);
    expect(Number.isFinite(single.points[0].y)).toBe(true);
  });
  it.each(["12h", "24h"] as const)("keeps %s time labels with the mmol/L chart scale", (timeFormat) => {
    const bounds = getTrendsBounds({ kind: "Custom range", start: "19-10-2026", end: "19-10-2026" }, now)!;
    const reading = record("formatted", 0);
    const summary = summarizeTrends([reading], "mmol/L", bounds, helpers, timeFormat);
    expect(summary.points[0].dateTime).toBe(formatDateTime(reading.measuredAt, timeFormat));
    const layout = getScatterLayout(summary.points, bounds, 360, "mmol/L", timeFormat);
    expect(layout.scale.step).toBe(1);
    expect(layout.scale.maximum).toBeLessThan(20);
    for (const tick of layout.xTicks) expect(tick.label).toBe(formatTime(tick.timestamp, timeFormat));
  });
  it("selects the nearest dot when touch targets overlap and retains independent coincident targets", () => {
    const point = summarize([record("a", 0)]).points[0];
    const points = [{ ...point, id: "a", x: 100, y: 100 }, { ...point, id: "b", x: 110, y: 110 }];
    expect(findScatterPointAt(points, 100, 100, null, "b")).toBe("a");
    expect(findScatterPointAt(points, 110, 110, "a", "a")).toBe("b");
    const duplicates = [points[0], { ...points[0], id: "duplicate" }];
    expect(findScatterPointAt(duplicates, 100, 100, null, "a")).toBe("a");
    expect(findScatterPointAt(duplicates, 100, 100, "a", "duplicate")).toBe("duplicate");
    expect(findScatterPointAt(duplicates, 100, 100, "duplicate", "a")).toBe("a");
  });
  it("keeps tooltips within the parent using their measured height", () => {
    for (const width of [240, 320, 600]) for (const tooltipHeight of [80, 160, 240]) {
      for (const point of [{ x: 10, y: 20 }, { x: width - 10, y: 280 }]) {
        const position = getScatterTooltipPosition(point, width, 330, tooltipHeight);
        expect(position.left).toBeGreaterThanOrEqual(8);
        expect(position.left + position.width).toBeLessThanOrEqual(width - 8);
        expect(position.width).toBeLessThanOrEqual(360);
        expect(position.top).toBeGreaterThanOrEqual(8);
        expect(position.top + tooltipHeight).toBeLessThanOrEqual(330 - 8);
      }
    }
  });
});
