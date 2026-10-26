import { formatGlucoseChartTimes, getGlucoseChartMeasurements, glucoseChartWindowMs, getGlucoseChartTicks } from "./glucoseChart";
import type { GlucoseMeasurement } from "../types";

const measurement = (id: string, measuredAt: string): GlucoseMeasurement => ({
  id, measuredAt, value: 120, unit: "mg/dL", context: "fasting", source: "manual", createdAt: measuredAt, updatedAt: measuredAt
});

it("includes every valid reading in (now - 8 hours, now], sorted by its UTC instant", () => {
  const now = Date.parse("2026-10-26T12:00:00Z");
  expect(glucoseChartWindowMs).toBe(8 * 60 * 60 * 1000);
  const recent = Array.from({ length: 80 }, (_, index) => measurement(String(index), new Date(now - index * 60_000).toISOString()));
  const readings = [
    measurement("expired", new Date(now - glucoseChartWindowMs).toISOString()),
    measurement("old", new Date(now - 13 * 60 * 60 * 1000).toISOString()),
    measurement("future", new Date(now + 1).toISOString()),
    measurement("invalid", "invalid"),
    measurement("offset", "2026-10-26T07:00:00+02:00"),
    ...recent
  ];
  const inputOrder = readings.map((item) => item.id);
  const result = getGlucoseChartMeasurements(readings, now);
  expect(result).toHaveLength(81);
  expect(result[0].id).toBe("offset");
  expect(result.at(-1)?.id).toBe("0");
  expect(readings.map((item) => item.id)).toEqual(inputOrder);
  expect(getGlucoseChartMeasurements(readings, now + 2 * glucoseChartWindowMs)).toEqual([]);
});

it("uses 8 elapsed hours across both Finnish clock changes", () => {
  // UTC boundaries remain 8h apart even when their local wall-clock hours differ.
  for (const end of ["2026-03-29T12:00:00Z", "2026-10-25T12:00:00Z"]) {
    const now = Date.parse(end);
    const inside = measurement("inside", new Date(now - glucoseChartWindowMs + 1).toISOString());
    const outside = measurement("outside", new Date(now - glucoseChartWindowMs).toISOString());
    expect(getGlucoseChartMeasurements([outside, inside], now)).toEqual([inside]);
  }
});

it("converts UTC instants to local summer/winter time and disambiguates the repeated hour", () => {
  const repeated = [measurement("summer", "2026-10-25T00:30:00Z"), measurement("winter", "2026-10-25T01:30:00Z")];
  const finnish = formatGlucoseChartTimes(repeated, "Europe/Helsinki");
  expect(finnish[0]).toMatch(/03:30.*GMT\+3/);
  expect(finnish[1]).toMatch(/03:30.*GMT\+2/);
  expect(formatGlucoseChartTimes(repeated, "UTC")).toEqual(expect.arrayContaining([
    expect.stringMatching(/00:30/), expect.stringMatching(/01:30/)
  ]));
  const spring = formatGlucoseChartTimes([
    measurement("before", "2026-03-29T00:30:00Z"), measurement("after", "2026-03-29T01:30:00Z")
  ], "Europe/Helsinki");
  expect(spring[0]).toMatch(/02:30/);
  expect(spring[1]).toMatch(/04:30/);
});


it("places ticks on even local hours, independent of measurement timestamps", () => {
  const now = Date.parse("2026-10-26T13:17:00Z");
  const ticks = getGlucoseChartTicks(now, "24h", "UTC");
  expect(ticks.map((tick) => tick.label)).toEqual(["06:00", "08:00", "10:00", "12:00"]);
  expect(ticks.every((tick) => tick.timestamp >= now - glucoseChartWindowMs && tick.timestamp <= now)).toBe(true);
  expect(getGlucoseChartTicks(now, "12h", "UTC").at(-1)?.label).toMatch(/12:00.*PM/);
  expect(getGlucoseChartTicks(now, "24h", "Asia/Kathmandu").map((tick) => tick.label)).toEqual(["12:00", "14:00", "16:00", "18:00"]);
});

it("skips missing spring hours and distinguishes repeated autumn axis hours", () => {
  const spring = getGlucoseChartTicks(Date.parse("2026-03-29T07:17:00Z"), "24h", "Europe/Berlin");
  expect(spring.map((tick) => tick.label)).toEqual(["04:00", "06:00", "08:00"]);
  const autumn = getGlucoseChartTicks(Date.parse("2026-10-25T07:17:00Z"), "24h", "Europe/Berlin");
  expect(autumn.map((tick) => tick.label)).toEqual(["02:00 GMT+2", "02:00 GMT+1", "04:00", "06:00", "08:00"]);
  expect(autumn[2].timestamp - autumn[1].timestamp).toBe(2 * 60 * 60 * 1000);
});
