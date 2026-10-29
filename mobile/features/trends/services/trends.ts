import { contentWidths, sizing, spacing } from "../../../constants/tokens";
import { getFormattingLanguage } from "../../../src/i18n/format";
import { formatDateTime, formatTime, type TimeFormat } from "../../../utils/time";
import { getTrendsScale } from "./trendsScale";
import { buildMeasuredAt } from "../../../utils/date";
import { getMockTrendsMeasurements } from "../api/mockTrends";
import { trendsMeasurementSchema } from "../schema/trendsMeasurement";
import type { TrendsBounds, TrendsHelpers, TrendsMeasurement, TrendsRange, TrendsSummary, TrendsUnit, TrendPoint } from "../types";

export const trendsDateOptions = ["Last 7 days", "Last 14 days", "Last 30 days", "Last 90 days", "Custom range"] as const;
export const trendsDateOptionKeys = {
  "Last 7 days": "trends:dates.sevenDaysLabel", "Last 14 days": "trends:dates.fourteenDaysLabel", "Last 30 days": "trends:dates.thirtyDaysLabel", "Last 90 days": "trends:dates.ninetyDaysLabel", "Custom range": "trends:dates.customLabel"
} as const;
export const getTrendsDemoMeasurements = () => getMockTrendsMeasurements();
export const localDayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

export function getTrendsBounds(range: TrendsRange, now = new Date()): TrendsBounds | null {
  let start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let last = new Date(start);
  if (range.kind === "Custom range") {
    const from = buildMeasuredAt(range.start, "12:00");
    const to = buildMeasuredAt(range.end, "12:00");
    if (!from || !to) return null;
    start = new Date(from); start.setHours(0, 0, 0, 0);
    last = new Date(to); last.setHours(0, 0, 0, 0);
  } else {
    const days = { "Last 7 days": 7, "Last 14 days": 14, "Last 30 days": 30, "Last 90 days": 90 }[range.kind];
    start.setDate(start.getDate() - days + 1);
  }
  const days = localDayNumber(last) - localDayNumber(start) + 1;
  if (days <= 0) return null;
  last.setDate(last.getDate() + 1);
  return { start: start.getTime(), end: last.getTime(), days };
}

export function summarizeTrends(measurements: TrendsMeasurement[], unit: TrendsUnit, bounds: TrendsBounds | null, helpers: TrendsHelpers, timeFormat: TimeFormat = "24h", language = getFormattingLanguage()): TrendsSummary {
  const points: TrendPoint[] = [];
  if (bounds) for (const measurement of measurements) {
    if (!trendsMeasurementSchema.safeParse(measurement).success) continue;
    const timestamp = new Date(measurement.measuredAt).getTime();
    if (!Number.isFinite(timestamp) || timestamp < bounds.start || timestamp >= bounds.end ||
        !Number.isFinite(measurement.value) || measurement.value <= 0 || !["mg/dL", "mmol/L"].includes(measurement.unit)) continue;
    const value = helpers.convertGlucose(measurement.value, measurement.unit, unit);
    if (!Number.isFinite(value) || value <= 0) continue;
    const contextLabel = measurement.context && Object.prototype.hasOwnProperty.call(helpers.glucoseContextLabels, measurement.context)
      ? helpers.glucoseContextLabels[measurement.context] : null;
    points.push({ id: measurement.id, value, timestamp,
      contextKey: measurement.context || null,
      dateTime: formatDateTime(timestamp, timeFormat, language), contextLabel });
  }
  points.sort((a, b) => a.timestamp - b.timestamp);
  const contexts = new Map<string, { total: number; count: number }>();
  const recorded = new Set<number>();
  let average = 0, minimum = Infinity, maximum = 0;
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    // Weighted mean avoids overflowing the sum for valid large readings.
    average = average * (index / (index + 1)) + point.value / (index + 1);
    minimum = Math.min(minimum, point.value); maximum = Math.max(maximum, point.value);
    recorded.add(localDayNumber(new Date(point.timestamp)));
    if (point.contextLabel) {
      const previous = contexts.get(point.contextKey!) ?? { total: 0, count: 0 };
      contexts.set(point.contextKey!, { total: previous.total * (previous.count / (previous.count + 1)) + point.value / (previous.count + 1), count: previous.count + 1 });
    }
  }
  const rows = ["fasting", "before_meal", "after_meal", "bedtime"].flatMap((key) => {
    const label = helpers.glucoseContextLabels[key];
    const data = contexts.get(key);
    return data ? [{ label, average: data.total, count: data.count }] : [];
  });
  return { points, average: points.length ? average : null, minimum: points.length ? minimum : null,
    maximum: points.length ? maximum : null, count: points.length,
    contexts: rows,
    recordedDays: recorded.size, days: bounds?.days ?? 0,
    measurementsPerDay: bounds && bounds.days > 0 ? points.length / bounds.days : null };
}

export function getScatterLayout(points: TrendPoint[], bounds: TrendsBounds, width: number, unit: TrendsUnit = "mg/dL", timeFormat: TimeFormat = "24h", language = getFormattingLanguage()) {
  // Retain the established SVG canvas (330–500 units) and axis insets;
  // these drawing coordinates are independent of screen/container sizing tokens.
  const height = Math.min(500, Math.max(330, width * 0.9 + 50));
  const left = 52, right = Math.max(left + 1, width - 18), top = 18, bottom = height - 44;
  const scale = getTrendsScale(points, unit);
  const { minimum, maximum } = scale;
  const span = maximum - minimum || 1;
  const timestamps = bounds.days > 1 && bounds.days <= 7
    ? Array.from({ length: bounds.days }, (_, index) => {
      const date = new Date(bounds.start); date.setDate(date.getDate() + index); date.setHours(12);
      return date.getTime();
    })
    : [bounds.start, (bounds.start + bounds.end) / 2, bounds.end - 1];
  return {
    height, left, right, top, bottom, scale,
    yTicks: Array.from({ length: Math.min(10, Math.round(span / scale.step)) + 1 }, (_, i) => {
      const value = Math.min(maximum, minimum + scale.step * i);
      return { value, y: bottom - ((value - minimum) / span) * (bottom - top) };
    }),
    xTicks: timestamps.map((timestamp) => ({ timestamp, x: left + ((timestamp - bounds.start) / (bounds.end - bounds.start)) * (right - left), label: bounds.days === 1 ? formatTime(timestamp, timeFormat, undefined, language) : bounds.days <= 7 ? new Date(timestamp).toLocaleDateString(language, { weekday: "short" }) : new Date(timestamp).toLocaleDateString(language, { day: "numeric", month: "short" }) })),
    points: points.map((point) => ({ ...point, x: left + ((point.timestamp - bounds.start) / (bounds.end - bounds.start)) * (right - left), y: bottom - ((point.value - minimum) / span) * (bottom - top) }))
  };
}

/** Select the nearest dot, retaining each coincident target's stable identity. */
export function findScatterPointAt(
  points: (TrendPoint & { x: number; y: number })[],
  x: number, y: number, _selectedId: string | null, fallbackId: string
): string {
  let nearestDistance: number = spacing.xxl;
  let nearest: typeof points = [];
  for (const point of points) {
    const distance = Math.hypot(point.x - x, point.y - y);
    if (distance < nearestDistance - 0.5) {
      nearestDistance = distance;
      nearest = [point];
    } else if (Math.abs(distance - nearestDistance) <= 0.5) nearest.push(point);
  }
  if (!nearest.length) return fallbackId;
  return nearest.find((point) => point.id === fallbackId)?.id ?? nearest[0].id;
}

export function getScatterTooltipPosition(point: { x: number; y: number }, width: number, height: number, tooltipHeight = 0) {
  const tooltipWidth = Math.max(0, Math.min(contentWidths["dialog-sm"], width - spacing.lg));
  const above = point.y - tooltipHeight - spacing.sm;
  const below = point.y + sizing["touch-compact"] / 2;
  return {
    width: tooltipWidth,
    left: Math.max(spacing.sm, Math.min(point.x - tooltipWidth / 2, width - tooltipWidth - spacing.sm)),
    top: Math.max(spacing.sm, Math.min(above >= spacing.sm ? above : below, height - tooltipHeight - spacing.sm))
  };
}
