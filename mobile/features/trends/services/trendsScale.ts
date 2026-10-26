import type { TrendPoint, TrendsUnit } from "../types";

/** Padded, outward-rounded display bounds; never a clinical target range. */
export function getTrendsScale(points: Pick<TrendPoint, "value">[], unit: TrendsUnit) {
  const values = points.map((p) => p.value).filter((value) => Number.isFinite(value) && value > 0);
  const minimumSpan = unit === "mg/dL" ? 60 : 3;
  if (!values.length) return { minimum: 0, maximum: minimumSpan, step: minimumSpan / 3 };
  let low = Infinity, high = 0;
  for (const value of values) { low = Math.min(low, value); high = Math.max(high, value); }
  const padding = Math.max((high - low) * 0.2, high * 0.05, minimumSpan / 2);
  const paddedLow = Math.max(0, low - padding);
  const paddedHigh = Math.min(Number.MAX_VALUE, high + Math.min(padding, Number.MAX_VALUE - high));
  const targetStep = Math.max((paddedHigh - paddedLow) / 5, unit === "mg/dL" ? 10 : 0.5);
  const magnitude = 10 ** Math.floor(Math.log10(targetStep));
  const fraction = targetStep / magnitude;
  const step = (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10) * magnitude;
  const minimum = Math.max(0, Math.floor(paddedLow / step) * step);
  const maximum = Math.min(Number.MAX_VALUE, Math.ceil(paddedHigh / step) * step);
  return { minimum, maximum, step };
}
