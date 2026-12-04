import { t } from "i18next";
import { appConfig } from "../../../constants/appConfig";
import { createMockGlucoseEntriesApi } from "../api/mockGlucoseEntriesApi";
import { createGlucoseEntriesApi, type GlucoseEntriesApiOptions, type GlucoseEntriesApi } from "../api/glucoseEntriesApi";
import { createGlucoseSubmissionService } from "./glucoseSubmission";
import type { GlucoseMeasurement, GlucoseMeasurementChanges, GlucoseTagOption, NewGlucoseMeasurement } from "../types";
import { sortGlucoseTagOptions, validateGlucoseTagName } from "./glucoseTags";

export interface GlucoseHistoryPage {
  measurements: GlucoseMeasurement[];
  nextCursor: string | null;
}

export interface GlucoseHistoryService {
  listTags: (signal?: AbortSignal) => Promise<GlucoseTagOption[]>;
  createTag: (name: string) => Promise<GlucoseTagOption>;
  listPage: (cursor?: string, signal?: AbortSignal) => Promise<GlucoseHistoryPage>;
  submit: (measurement: NewGlucoseMeasurement) => Promise<GlucoseMeasurement>;
  update: (measurement: GlucoseMeasurement, changes: GlucoseMeasurementChanges) => Promise<GlucoseMeasurement>;
  remove: (measurement: GlucoseMeasurement) => Promise<void>;
}

export function createGlucoseHistoryService(api: GlucoseEntriesApi) {
  const submission = createGlucoseSubmissionService(api);
  return {
    submit: submission.submit,
    async createTag(name: string): Promise<GlucoseTagOption> {
      const tag = await api.createTag(validateGlucoseTagName(name, []));
      return { id: tag.id, name: tag.name, usageCount: 0, recentUsageCount: 0 };
    },
    async listTags(signal?: AbortSignal): Promise<GlucoseTagOption[]> {
      const catalog: GlucoseTagOption[] = [];
      const seenCursors = new Set<string>();
      let cursor: string | undefined;
      do {
        const page = await api.listTagPage({ cursor, signal });
        for (const tag of page.items) {
          if (tag.archived_at === null) catalog.push({ id: tag.id, name: tag.name, usageCount: tag.usage_count, recentUsageCount: tag.recent_usage_count });
        }
        if (!page.next_cursor) break;
        if (seenCursors.has(page.next_cursor)) throw new Error(t("glucose:errors.repeatedCursor"));
        seenCursors.add(page.next_cursor);
        cursor = page.next_cursor;
      } while (cursor);
      return sortGlucoseTagOptions(catalog);
    },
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
        if (seenCursors.has(tags.next_cursor)) throw new Error(t("glucose:errors.repeatedCursor"));
        seenCursors.add(tags.next_cursor);
        tagCursor = tags.next_cursor;
      }
      if (neededTags.size) throw new Error(t("glucose:errors.missingTags"));
      return {
        measurements: page.items.map(entry => ({
          id: entry.id, value: entry.value, unit: entry.unit, measuredAt: entry.measured_at,
          context: entry.context, note: entry.note ?? undefined, source: entry.source,
          tags: entry.tag_ids.map(id => names.get(id)!),
          createdAt: entry.created_at, updatedAt: entry.updated_at
        })),
        nextCursor: page.next_cursor
      };
    },
    update: submission.update,
    remove: submission.remove
  };
}

export function createGlucoseBackend(options: GlucoseEntriesApiOptions) {
  const api = appConfig.useMocks ? createMockGlucoseEntriesApi() : createGlucoseEntriesApi(options);
  return createGlucoseHistoryService(api);
}

export interface GlucoseRemoteBackend {
  accountId: string;
  service: ReturnType<typeof createGlucoseBackend>;
}
