import type { GlucoseMeasurement } from "../types";
import { timeOptions, type TimeFormat } from "../../../utils/time";
import { getFormattingLanguage } from "../../../src/i18n/format";

export const glucoseChartWindowMs = 8 * 60 * 60 * 1000;

/** A rolling elapsed-time window, independent of local calendar days and DST. */
export function getGlucoseChartMeasurements(measurements: GlucoseMeasurement[], now: number) {
  const start = now - glucoseChartWindowMs;
  return measurements
    .filter((measurement) => {
      const time = Date.parse(measurement.measuredAt);
      return Number.isFinite(time) && time > start && time <= now;
    })
    .slice()
    .sort((a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt) || a.id.localeCompare(b.id));
}

/** Format in the device timezone; distinguish repeated wall-clock times at fall-back. */
export function formatGlucoseChartTimes(measurements: GlucoseMeasurement[], timeZone?: string, format: TimeFormat = "24h", language = getFormattingLanguage()) {
  return formatAxisTimes(measurements.map((measurement) => Date.parse(measurement.measuredAt)), format, language, timeZone);
}

function formatAxisTimes(timestamps: number[], format: TimeFormat, language: string, timeZone?: string) {
  const options = timeOptions(format, timeZone);
  const clock = new Intl.DateTimeFormat(language, options);
  const withOffset = new Intl.DateTimeFormat(language, { ...options, timeZoneName: "shortOffset" });
  const labels = timestamps.map((timestamp) => {
    const date = new Date(timestamp);
    return { clock: clock.format(date), offset: withOffset.format(date) };
  });
  const offsetsByClock = new Map<string, Set<string>>();
  for (const label of labels) {
    const offsets = offsetsByClock.get(label.clock) ?? new Set<string>();
    offsets.add(label.offset);
    offsetsByClock.set(label.clock, offsets);
  }
  return labels.map((label) => offsetsByClock.get(label.clock)!.size > 1 ? label.offset : label.clock);
}

/** Even local hours, on the hour; UTC iteration handles skipped/repeated DST hours. */
export function getGlucoseChartTicks(now: number, format: TimeFormat = "24h", timeZone?: string, language = getFormattingLanguage()) {
  const start = now - glucoseChartWindowMs;
  const localClock = new Intl.DateTimeFormat(language, { ...timeOptions("24h", timeZone), numberingSystem: "latn" });
  const timestamps: number[] = [];
  // Minute steps also cover zones whose offsets are 30 or 45 minutes from UTC.
  const minute = 60_000;
  for (let time = Math.ceil(start / minute) * minute; time <= now; time += minute) {
    const parts = localClock.formatToParts(time);
    const hour = Number(parts.find((part) => part.type === "hour")?.value);
    const minutes = Number(parts.find((part) => part.type === "minute")?.value);
    if (hour % 2 === 0 && minutes === 0) timestamps.push(time);
  }
  const labels = formatAxisTimes(timestamps, format, language, timeZone);
  return timestamps.map((timestamp, index) => ({ timestamp, label: labels[index] }));
}
