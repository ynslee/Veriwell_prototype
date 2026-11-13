import { getHistoryDateBounds, getHistoryGroups, reviewRecords } from "./history";
import type { HistoryRecord, HistoryDateFilter } from "../types";

import { createDemoMeals } from "../../../fixtures/meals";
import { glucoseTestMeasurements } from "../../../test-utils/glucoseFixtures";

const now = new Date(2026, 9, 19, 12);
const record = (id: string, daysAgo: number, hour = 12): HistoryRecord => {
  const date = new Date(now);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, 0, 0, 0);
  return { id, category: "Glucose", measuredAt: date.toISOString() };
};
const records = [record("old", 30), record("yesterday", 1), record("todayEarly", 0, 0), record("weekEdge", 6), record("outsideWeek", 7), record("todayLate", 0, 23), record("monthEdge", 29), record("tomorrow", -1)];
const ids = (filter: HistoryDateFilter) => getHistoryGroups(records, "All", filter, now).flatMap((group) => group.records.map((item) => item.id));

describe("local History filtering", () => {
  it("uses local midnight boundaries and sorts newest first without mutating input", () => {
    expect(ids({ kind: "Today" })).toEqual(["todayLate", "todayEarly"]);
    expect(ids({ kind: "Yesterday" })).toEqual(["yesterday"]);
    expect(records[0].id).toBe("old");
    const bounds = getHistoryDateBounds({ kind: "Today" }, now)!;
    expect(bounds.start).toBe(new Date(2026, 9, 19).getTime());
    expect(bounds.end).toBe(new Date(2026, 9, 20).getTime());
  });
  it("includes today and the preceding 6 or 29 calendar days", () => {
    expect(ids({ kind: "Last 7 days" })).toEqual(["todayLate", "todayEarly", "yesterday", "weekEdge"]);
    expect(ids({ kind: "Last 30 days" })).toEqual(["todayLate", "todayEarly", "yesterday", "weekEdge", "outsideWeek", "monthEdge"]);
  });
  it("includes the entire custom end day and groups by full local date", () => {
    const groups = getHistoryGroups(records, "Glucose", { kind: "Custom range", start: "18-10-2026", end: "19-10-2026" }, now);
    expect(groups.map((group) => group.label)).toEqual(["Today", "Yesterday"]);
    expect(groups[0].records.map((item) => item.id)).toEqual(["todayLate", "todayEarly"]);
    expect(ids({ kind: "Custom range", start: "19-10-2026", end: "19-10-2026" })).toEqual(["todayLate", "todayEarly"]);
  });
  it("returns empty results for categories without records and invalid ranges", () => {
    for (const category of ["Meals", "Meds", "Activity"] as const) expect(getHistoryGroups(records, category, { kind: "Last 30 days" }, now)).toEqual([]);
    expect(ids({ kind: "Custom range", start: "20-10-2026", end: "18-10-2026" })).toEqual([]);
    expect(ids({ kind: "Custom range", start: "bad", end: "18-10-2026" })).toEqual([]);
  });
  it("crosses month, year, and daylight-saving boundaries using calendar arithmetic", () => {
    for (const date of [new Date(2026, 0, 2, 12), new Date(2026, 2, 30, 12), new Date(2026, 9, 26, 12)]) {
      const bounds = getHistoryDateBounds({ kind: "Last 7 days" }, date)!;
      const start = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 6);
      const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
      expect(bounds).toEqual({ start: start.getTime(), end: end.getTime() });
    }
  });
  it("keeps the same month/day in different years in separate groups", () => {
    const data = [record("current", 0), { ...record("previous", 0), measuredAt: new Date(2025, 9, 19, 12).toISOString() }];
    const groups = getHistoryGroups(data, "All", { kind: "Custom range", start: "01-01-2025", end: "31-12-2026" }, now);
    expect(groups.map((group) => group.date)).toEqual(["19-10-2026", "19-10-2025"]);
  });
});

it("interleaves meal and glucose records by time with stable source identities", () => {
  const meal = createDemoMeals(now)[0]; meal.loggedAt = record("time", 0, 12).measuredAt;
  const measurement = { ...glucoseTestMeasurements[0], id: meal.id, measuredAt: record("time", 0, 10).measuredAt };
  const merged = reviewRecords([measurement], [meal, { ...meal, name: "Repeated page item" }, { ...meal, id: "deleted", deletedAt: now.toISOString() }]);
  const all = getHistoryGroups(merged, "All", { kind: "Today" }, now).flatMap(group => group.records);
  expect(all.map(row => row.category)).toEqual(["Meals", "Glucose"]);
  expect(all.map(row => row.id)).toEqual([meal.id, meal.id]);
  expect(getHistoryGroups(merged, "Meals", { kind: "Today" }, now)[0].records).toEqual([expect.objectContaining({ meal })]);
  expect(getHistoryGroups(merged, "Glucose", { kind: "Today" }, now)[0].records).toEqual([expect.objectContaining({ measurement })]);
});
