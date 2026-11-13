import { localDayKey } from "./todayClock";
import type { TodayGlucoseLog } from "../types";

export function localGlucoseLogs(measurements: { id: string; value: number; unit: TodayGlucoseLog["unit"]; context: TodayGlucoseLog["context"]; measuredAt: string }[], now: Date, timeZone: string): TodayGlucoseLog[] {
  const day = localDayKey(now, timeZone);
  return measurements.filter(m => new Date(m.measuredAt) <= now && localDayKey(new Date(m.measuredAt), timeZone) === day)
    .sort((a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime() || b.id.localeCompare(a.id))
    .slice(0, 10).map(m => ({ kind: "glucose", id: m.id, occurredAt: m.measuredAt, value: String(m.value), unit: m.unit, context: m.context }));
}
export function parseDailyCarbohydrateLimit(input: string): string | null | undefined {
  const value = input.trim().replace(",", ".");
  if (!value) return null;
  if (!/^(0|[1-9]\d{0,5})(\.\d{1,2})?$/.test(value) || Number(value) <= 0) return undefined;
  return value;
}
