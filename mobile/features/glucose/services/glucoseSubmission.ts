import { createGlucoseEntriesApi, GlucoseApiError, type GlucoseEntriesApi } from "../api/glucoseEntriesApi";
import { glucoseEntryCreateRequestSchema } from "../schemas/glucoseApi";
import type { GlucoseMeasurement, NewGlucoseMeasurement } from "../types";
import { glucoseTagKey, cleanGlucoseTagName } from "./glucoseTags";

/** Persist tags first, then create the entry with their server-owned IDs. */
export function createGlucoseSubmissionService(api: GlucoseEntriesApi) {
  return {
    async submit(measurement: NewGlucoseMeasurement): Promise<GlucoseMeasurement> {
      if (measurement.context === "before_sleep" || measurement.context === "random") {
        throw new Error("This glucose context is no longer supported. Choose another context.");
      }
      // Reject invalid measurements before creating any reusable tags remotely.
      const entryRequest = glucoseEntryCreateRequestSchema.parse({
        value: measurement.value,
        unit: measurement.unit,
        measured_at: measurement.measuredAt,
        context: measurement.context,
        note: measurement.note?.trim() || undefined,
        source: "manual",
        tag_ids: []
      });
      const wantedTags = measurement.tags ?? [];
      let availableTags = await api.listTags();
      const tagIds: string[] = [];
      const resolvedNames: string[] = [];

      for (const rawName of wantedTags) {
        const name = cleanGlucoseTagName(rawName);
        let tag = availableTags.find((item) => glucoseTagKey(item.name) === glucoseTagKey(name));
        if (!tag) {
          try {
            tag = await api.createTag(name);
          } catch (error) {
            // A simultaneous request may have created the same normalized name.
            // Re-read the active catalog after conflict and use that tag if present.
            if (!(error instanceof GlucoseApiError) || error.status !== 409 || error.code !== "TAG_ALREADY_EXISTS") {
              throw error;
            }
            availableTags = await api.listTags();
            tag = availableTags.find((item) => glucoseTagKey(item.name) === glucoseTagKey(name));
            if (!tag) throw error;
          }
          availableTags = [...availableTags.filter((item) => item.id !== tag?.id), tag];
        }
        if (tag.archived_at !== null) {
          throw new Error(`The tag “${name}” is archived. Restore it before using it again.`);
        }
        tagIds.push(tag.id);
        resolvedNames.push(tag.name);
      }

      const saved = await api.create({ ...entryRequest, tag_ids: tagIds });

      return {
        ...measurement,
        value: saved.value,
        unit: saved.unit,
        context: saved.context,
        note: saved.note ?? undefined,
        id: saved.id,
        measuredAt: saved.measured_at,
        source: saved.source,
        tags: resolvedNames,
        createdAt: saved.created_at,
        updatedAt: saved.updated_at
      };
    }
  };
}

export type GlucoseSubmissionService = ReturnType<typeof createGlucoseSubmissionService>;

/** Creates the remote submission callback, using the active account's rotating token session. */
export function createApiGlucoseSubmission(
  baseUrl: string,
  getAccessToken: () => Promise<string | null>,
  refreshAccessToken: () => Promise<string | null>
) {
  const api = createGlucoseEntriesApi({ baseUrl, getAccessToken, refreshAccessToken });
  return createGlucoseSubmissionService(api).submit;
}
