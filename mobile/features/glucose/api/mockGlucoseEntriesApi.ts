import { t } from "i18next";
import { mockGlucoseStore } from "../../../fixtures/mockGlucoseStore";
import { earliestLogDate } from "../../../utils/date";
import { GlucoseApiError, type GlucoseEntriesApi } from "./glucoseEntriesApi";
import { glucoseEntryCreateRequestSchema, type GlucoseEntryCreateRequest, type GlucoseEntryResponse } from "../schemas/glucoseApi";

/** One store per JS session; returned snapshots cannot mutate stored fixtures. */
const { entries, tags } = mockGlucoseStore;
let sequence = 10000;
const nextId = () => `00000000-0000-4000-8000-${String(sequence++).padStart(12, "0")}`;
const snapshot = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function page<T>(items: T[], cursor?: string, limit = 20) {
  const offset = cursor ? Number(cursor) : 0;
  if (!Number.isInteger(offset) || offset < 0) throw new GlucoseApiError("http", "Invalid mock cursor.", { status: 400 });
  return snapshot({ items: items.slice(offset, offset + limit), next_cursor: offset + limit < items.length ? String(offset + limit) : null });
}
function findEntry(id: string) {
  const entry = entries.find(item => item.id === id);
  if (!entry) throw new GlucoseApiError("http", t("glucose:errors.mockMissingReading"), { status: 404 });
  return entry;
}
function save(input: GlucoseEntryCreateRequest, previous?: GlucoseEntryResponse): GlucoseEntryResponse {
  const request = glucoseEntryCreateRequestSchema.parse(input);
  const measuredAt = new Date(request.measured_at);
  if (measuredAt.getTime() !== Date.parse(previous?.measured_at ?? "") && measuredAt < earliestLogDate()) {
    throw new GlucoseApiError("http", t("common:dateValidation.tooOld"), { status: 422 });
  }
  if (request.tag_ids?.some(id => !tags.some(tag => tag.id === id && tag.archived_at === null))) {
    throw new GlucoseApiError("http", t("glucose:errors.mockUnknownTag"), { status: 400 });
  }
  const now = new Date().toISOString();
  return {
    id: previous?.id ?? nextId(),
    value: request.unit === "mmol/L" ? Math.round(request.value * 18 * 1000) / 1000 : request.value,
    unit: "mg/dL", measured_at: measuredAt.toISOString(),
    context: request.context, note: request.note ?? null, source: "manual",
    tag_ids: request.tag_ids ?? [], created_at: previous?.created_at ?? now, updated_at: now
  };
}
export function createMockGlucoseEntriesApi(): GlucoseEntriesApi {
  return {
    async listEntries(options = {}) {
      const rows = entries.filter(row => (!options.from || Date.parse(row.measured_at) >= Date.parse(options.from)) && (!options.to || Date.parse(row.measured_at) < Date.parse(options.to)));
      return page(rows.sort((a, b) => b.measured_at.localeCompare(a.measured_at) || b.id.localeCompare(a.id)), options.cursor, options.limit ?? 20);
    },
    async listTags() { return snapshot(tags.filter(tag => tag.archived_at === null)); },
    async listTagPage(options = {}) {
      const weekAgo = Date.now() - 7 * 86400000;
      return page(tags.filter(tag => options.includeArchived || tag.archived_at === null).map(tag => ({
        ...tag,
        usage_count: entries.filter(entry => entry.tag_ids.includes(tag.id)).length,
        recent_usage_count: entries.filter(entry => entry.tag_ids.includes(tag.id) && Date.parse(entry.measured_at) >= weekAgo).length
      })), options.cursor);
    },
    async create(input) {
      const entry = save(input);
      entries.push(entry);
      return snapshot(entry);
    },
    async updateEntry(id, input) {
      const original = findEntry(id);
      const updated = save(input, original);
      entries.splice(entries.indexOf(original), 1, updated);
      return snapshot(updated);
    },
    async deleteEntry(id) { entries.splice(entries.indexOf(findEntry(id)), 1); },
    async createTag(rawName) {
      const name = rawName.trim().replace(/\s+/g, " ");
      if (!name || name.length > 40) throw new GlucoseApiError("http", t("glucose:errors.mockNameLength"), { status: 400 });
      if (tags.some(tag => tag.name.toLowerCase() === name.toLowerCase())) {
        throw new GlucoseApiError("http", t("glucose:errors.mockDuplicateTag"), { status: 409, code: "TAG_ALREADY_EXISTS" });
      }
      const now = new Date().toISOString();
      const tag = { id: nextId(), name, archived_at: null, created_at: now, updated_at: now };
      tags.push(tag);
      return snapshot(tag);
    }
  };
}
