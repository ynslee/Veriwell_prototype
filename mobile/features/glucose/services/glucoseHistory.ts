import { createGlucoseEntriesApi, type GlucoseEntriesApiOptions, type GlucoseEntriesApi } from "../api/glucoseEntriesApi";
import { createGlucoseSubmissionService } from "./glucoseSubmission";
import type { GlucoseMeasurement } from "../types";

export interface GlucoseHistoryPage {
  measurements: GlucoseMeasurement[];
  nextCursor: string | null;
}

export function createGlucoseHistoryService(api: GlucoseEntriesApi) {
  return {
    async listPage(cursor?: string, signal?: AbortSignal): Promise<GlucoseHistoryPage> {
      const page = await api.listEntries({ cursor, signal });
      const neededTags = new Set(page.items.flatMap(entry => entry.tag_ids));
      const names = new Map<string, string>();
      const seenCursors = new Set<string>();
      let tagCursor: string | undefined;
      // Resolve only the tags referenced by this entry page, retaining archived names.
      while (neededTags.size > 0) {
        const tags = await api.listTagPage({ cursor: tagCursor, includeArchived: true, signal });
        for (const tag of tags.items) {
          if (neededTags.delete(tag.id)) names.set(tag.id, tag.name);
        }
        if (!tags.next_cursor) break;
        if (seenCursors.has(tags.next_cursor)) throw new Error("The API returned a repeated tag cursor.");
        seenCursors.add(tags.next_cursor);
        tagCursor = tags.next_cursor;
      }
      if (neededTags.size) throw new Error("Some measurement tags could not be loaded. Refresh history to try again.");
      return {
        measurements: page.items.map(entry => ({
          id: entry.id, value: entry.value, unit: entry.unit, measuredAt: entry.measured_at,
          context: entry.context, note: entry.note ?? undefined, source: entry.source,
          tags: entry.tag_ids.map(id => names.get(id)!),
          createdAt: entry.created_at, updatedAt: entry.updated_at
        })),
        nextCursor: page.next_cursor
      };
    }
  };
}

export function createGlucoseBackend(options: GlucoseEntriesApiOptions) {
  const api = createGlucoseEntriesApi(options);
  return { ...createGlucoseHistoryService(api), ...createGlucoseSubmissionService(api) };
}

export interface GlucoseRemoteBackend {
  accountId: string;
  service: ReturnType<typeof createGlucoseBackend>;
}
