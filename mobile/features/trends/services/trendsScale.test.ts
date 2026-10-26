import { getTrendsScale } from "./trendsScale";
import { getScatterLayout, getTrendsBounds } from "./trends";

it.each([
  [110, 145], [85, 190], [170, 260], [65, 85], [108, 108], [0.01, 1000], [Number.MAX_VALUE, Number.MAX_VALUE]
])("includes %s–%s without clipping or negative bounds", (low, high) => {
  const scale = getTrendsScale([{ value: low }, { value: high }], "mg/dL");
  expect(scale.minimum).toBeGreaterThanOrEqual(0);
  expect(scale.minimum).toBeLessThanOrEqual(low);
  expect(scale.maximum).toBeGreaterThanOrEqual(high);
  expect(Number.isFinite(scale.maximum)).toBe(true);
  expect(scale.maximum - scale.minimum).toBeGreaterThan(0);
});
it("pads and rounds outward using readable unit-specific steps", () => {
  expect(getTrendsScale([{ value: 110 }, { value: 145 }], "mg/dL")).toEqual({ minimum: 80, maximum: 180, step: 20 });
  const mmol = getTrendsScale([{ value: 6 }, { value: 8 }], "mmol/L");
  expect(mmol).toEqual({ minimum: 4, maximum: 10, step: 1 });
  expect(getTrendsScale([], "mmol/L")).toEqual({ minimum: 0, maximum: 3, step: 1 });
  expect(getTrendsScale([{ value: 6 }], "mmol/L").maximum - getTrendsScale([{ value: 6 }], "mmol/L").minimum).toBeGreaterThanOrEqual(3);
});
it("uses the full selected domain for same-day timestamps in chronological positions", () => {
  const bounds = getTrendsBounds({ kind: "Last 7 days" }, new Date(2026, 9, 26))!;
  const points = [8, 14, 19].map((hour) => ({ id: String(hour), timestamp: new Date(2026, 9, 22, hour).getTime(), value: 108, dateTime: "", contextLabel: null }));
  const layout = getScatterLayout(points, bounds, 360);
  expect(layout.points[0].x).toBeLessThan(layout.points[1].x);
  expect(layout.points[1].x).toBeLessThan(layout.points[2].x);
  for (const point of layout.points) expect((point.x - layout.left) / (layout.right - layout.left)).toBeCloseTo((point.timestamp - bounds.start) / (bounds.end - bounds.start));
  expect(layout.yTicks[0].value).toBe(layout.scale.minimum);
  expect(layout.yTicks.at(-1)?.value).toBe(layout.scale.maximum);
});
