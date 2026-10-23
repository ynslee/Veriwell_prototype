import type { GlucoseMeasurement, GlucoseTag, GlucoseTagOption } from "../types";
import { glucoseTagNameSchema } from "../schema/glucoseTag";
import { glucoseTagSuggestions, normalizeGlucoseTags } from "./glucose";

export function getGlucoseTagCatalog(measurements: GlucoseMeasurement[], selectedTags: string[]): string[] {
  return normalizeGlucoseTags([
    ...glucoseTagSuggestions,
    ...measurements.flatMap((measurement) => measurement.tags ?? []),
    ...selectedTags
  ]);
}

export function searchGlucoseTags(tags: string[], query: string): string[] {
  const search = query.trim().toLowerCase();
  return normalizeGlucoseTags(tags).filter((tag) => tag.toLowerCase().includes(search));
}

export function glucoseTagKey(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function cleanGlucoseTagName(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ");
}

export function validateGlucoseTagName(name: string, tags: GlucoseTag[], exceptId?: string): string {
  const cleaned = cleanGlucoseTagName(name);
  const result = glucoseTagNameSchema.safeParse(cleaned);
  if (!result.success) throw new Error(result.error.issues[0].message);
  if (tags.some((tag) => tag.id !== exceptId && glucoseTagKey(tag.name) === glucoseTagKey(cleaned))) {
    throw new Error("You already have a tag with that name.");
  }
  return cleaned;
}

export function mergeLocalGlucoseTags(tags: GlucoseTag[], names: string[], createId: () => string) {
  const next = [...tags];
  for (const name of names) {
    const cleaned = cleanGlucoseTagName(name);
    if (cleaned && !next.some((tag) => glucoseTagKey(tag.name) === glucoseTagKey(cleaned))) {
      next.push({ id: createId(), name: cleaned });
    }
  }
  return next;
}

export function resolveGlucoseTagNames(tags: GlucoseTag[], names: string[]): string[] {
  return normalizeGlucoseTags(names.map((name) => tags.find((tag) => glucoseTagKey(tag.name) === glucoseTagKey(name))?.name ?? name));
}

export function getGlucoseTagUsage(name: string, measurements: GlucoseMeasurement[]): number {
  return measurements.filter((record) => record.tags?.some((tag) => glucoseTagKey(tag) === glucoseTagKey(name))).length;
}

const TAG_RANKING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function getGlucoseTagOptions(tags: GlucoseTag[], measurements: GlucoseMeasurement[], now = new Date()): GlucoseTagOption[] {
  const recentMeasurements = measurements.filter(record => {
    const measuredAt = Date.parse(record.measuredAt);
    return measuredAt >= now.getTime() - TAG_RANKING_WINDOW_MS && measuredAt <= now.getTime();
  });
  return sortGlucoseTagOptions(tags.map((tag) => ({
    ...tag,
    usageCount: getGlucoseTagUsage(tag.name, measurements),
    recentUsageCount: getGlucoseTagUsage(tag.name, recentMeasurements)
  })));
}

export function sortGlucoseTagOptions(tags: GlucoseTagOption[]): GlucoseTagOption[] {
  return [...tags].sort((left, right) => right.recentUsageCount - left.recentUsageCount
    || glucoseTagKey(left.name).localeCompare(glucoseTagKey(right.name))
    || left.id.localeCompare(right.id));
}

export function filterGlucoseTagOptions(tags: GlucoseTagOption[], query: string) {
  return tags.filter((tag) => glucoseTagKey(tag.name).includes(glucoseTagKey(query)));
}

export function renameLocalGlucoseTag(tags: GlucoseTag[], measurements: GlucoseMeasurement[], id: string, name: string, now = new Date()) {
  const original = tags.find((tag) => tag.id === id);
  if (!original) throw new Error("This tag is no longer available.");
  const cleaned = validateGlucoseTagName(name, tags, id);
  const updated = { ...original, name: cleaned };
  return {
    tag: updated,
    tags: tags.map((tag) => tag.id === id ? updated : tag),
    measurements: measurements.map((record) => record.tags?.some((tag) => glucoseTagKey(tag) === glucoseTagKey(original.name)) ? {
      ...record,
      tags: normalizeGlucoseTags(record.tags.map((tag) => glucoseTagKey(tag) === glucoseTagKey(original.name) ? cleaned : tag)),
      updatedAt: now.toISOString()
    } : record)
  };
}

export function deleteLocalGlucoseTag(tags: GlucoseTag[], measurements: GlucoseMeasurement[], id: string) {
  const original = tags.find((tag) => tag.id === id);
  if (!original) throw new Error("This tag is no longer available.");
  const count = getGlucoseTagUsage(original.name, measurements);
  if (count > 0) throw new Error(`This tag is used in ${count} saved ${count === 1 ? "reading" : "readings"}. Remove those associations before deleting it.`);
  return tags.filter((tag) => tag.id !== id);
}
