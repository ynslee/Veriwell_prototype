import { t } from "i18next";
import { createGlucoseEntriesApi, GlucoseApiError, type GlucoseEntriesApi, type GlucoseEntriesApiOptions } from "../api/glucoseEntriesApi";
import type { GlucoseMeasurement } from "../types";

export type GlucoseRangeReading = Pick<GlucoseMeasurement, "id" | "value" | "unit" | "measuredAt" | "context">;
export interface GlucoseRange { from: string; to: string }

/** Publish a range only after every cursor page has been read successfully. */
export function createGlucoseRangeService(api: GlucoseEntriesApi) {
  return {
    async read(range: GlucoseRange, signal?: AbortSignal): Promise<GlucoseRangeReading[]> {
      const from = Date.parse(range.from), to = Math.min(Date.parse(range.to), Date.now() + 1);
      if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) throw new RangeError("Invalid glucose date range.");
      const end = new Date(to).toISOString();
      const readings = new Map<string, GlucoseRangeReading>();
      const seen = new Set<string>();
      let cursor: string | undefined;
      do {
        if (signal?.aborted) { const error = new Error("Aborted"); error.name = "AbortError"; throw error; }
        const page = await api.listEntries({ from: range.from, to: end, limit: 100, cursor, signal });
        for (const row of page.items) {
          const measuredAt = Date.parse(row.measured_at);
          if (measuredAt >= from && measuredAt < to && !readings.has(row.id)) readings.set(row.id, { id: row.id, value: row.value, unit: row.unit, measuredAt: row.measured_at, context: row.context });
        }
        if (!page.next_cursor) break;
        if (seen.has(page.next_cursor)) throw new GlucoseApiError("invalid_response", t("glucose:errors.repeatedEntryCursor"));
        seen.add(page.next_cursor); cursor = page.next_cursor;
      } while (cursor);
      return [...readings.values()].sort((a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt) || a.id.localeCompare(b.id));
    }
  };
}

/** Account activation leases stop a delayed request from acquiring later credentials. */
export function createGlucoseRangeLease(options: GlucoseEntriesApiOptions) {
  let active = false, generation = 0;
  const guarded = async (callback: () => Promise<string | null>) => {
    const started = generation;
    if (!active) return null;
    const token = await callback();
    return active && generation === started ? token : null;
  };
  return {
    service: createGlucoseRangeService(createGlucoseEntriesApi({ ...options,
      getAccessToken: () => guarded(options.getAccessToken),
      refreshAccessToken: options.refreshAccessToken ? () => guarded(options.refreshAccessToken!) : undefined })),
    activate: () => { active = true; }, deactivate: () => { active = false; generation++; }
  };
}
