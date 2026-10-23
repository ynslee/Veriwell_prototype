import { GlucoseApiError, type GlucoseEntriesApi } from "../api/glucoseEntriesApi";
import { glucoseEntryCreateRequestSchema } from "../schemas/glucoseApi";
import type { GlucoseMeasurement, GlucoseMeasurementChanges, NewGlucoseMeasurement } from "../types";
import { glucoseTagKey, cleanGlucoseTagName } from "./glucoseTags";

async function resolveTagIds(api: GlucoseEntriesApi, tagNames: string[]) {
  let availableTags = await api.listTags();
  const tagIds: string[] = [];
  const resolvedNames: string[] = [];

  for (const rawName of tagNames) {
    const name = cleanGlucoseTagName(rawName);
    let tag = availableTags.find((item) => glucoseTagKey(item.name) === glucoseTagKey(name));
    if (!tag) {
      try {
        tag = await api.createTag(name);
      } catch (error) {
        // A simultaneous request may have created the same normalized name.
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
  return { tagIds, resolvedNames };
}

function mapSavedEntry(measurement: NewGlucoseMeasurement, saved: Awaited<ReturnType<GlucoseEntriesApi["create"]>>, tags: string[]): GlucoseMeasurement {
  return {
    ...measurement,
    value: saved.value,
    unit: saved.unit,
    context: saved.context,
    note: saved.note ?? undefined,
    id: saved.id,
    measuredAt: saved.measured_at,
    source: saved.source,
    tags,
    createdAt: saved.created_at,
    updatedAt: saved.updated_at
  };
}

/** Persist tags first, then create or update entries with server-owned tag IDs. */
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
      const { tagIds, resolvedNames } = await resolveTagIds(api, measurement.tags ?? []);
      const saved = await api.create({ ...entryRequest, tag_ids: tagIds });
      return mapSavedEntry(measurement, saved, resolvedNames);
    },
    async update(measurement: GlucoseMeasurement, changes: GlucoseMeasurementChanges): Promise<GlucoseMeasurement> {
      if (measurement.source !== "manual") throw new Error("Device-sourced glucose readings cannot be edited.");
      const next = { ...measurement, ...changes };
      if (next.context === "before_sleep" || next.context === "random") {
        throw new Error("This glucose context is no longer supported. Choose another context.");
      }
      const entryRequest = glucoseEntryCreateRequestSchema.parse({
        value: next.value,
        unit: next.unit,
        measured_at: next.measuredAt,
        context: next.context,
        note: next.note?.trim() || null,
        source: "manual",
        tag_ids: []
      });
      const { tagIds, resolvedNames } = await resolveTagIds(api, next.tags ?? []);
      const saved = await api.updateEntry(measurement.id, { ...entryRequest, tag_ids: tagIds });
      return mapSavedEntry(next, saved, resolvedNames);
    },
    async remove(measurement: GlucoseMeasurement): Promise<void> {
      if (measurement.source !== "manual") throw new Error("Device-sourced glucose readings cannot be deleted.");
      await api.deleteEntry(measurement.id);
    }
  };
}

export type GlucoseSubmissionService = ReturnType<typeof createGlucoseSubmissionService>;
