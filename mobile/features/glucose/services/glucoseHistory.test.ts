import { createGlucoseHistoryService } from "./glucoseHistory";
import type { GlucoseEntriesApi } from "../api/glucoseEntriesApi";
import type { GlucoseEntryResponse } from "../schemas/glucoseApi";

const tagId = "313e9745-d2e8-4e70-8ddd-d7704d03b3c2";
const entry: GlucoseEntryResponse = {
  id: "c124bca0-59fd-4685-8a78-99fd8dd3f100", value: 112.125, unit: "mg/dL",
  measured_at: "2026-10-16T08:30:00Z", context: "fasting", source: "manual",
  note: null, tag_ids: [tagId], created_at: "2026-10-16T08:35:00Z", updated_at: "2026-10-16T08:35:00Z"
};

function makeApi(): GlucoseEntriesApi {
  return {
    create: jest.fn(), updateEntry: jest.fn(), deleteEntry: jest.fn(), listTags: jest.fn(), createTag: jest.fn(),
    listEntries: jest.fn().mockResolvedValue({ items: [entry], next_cursor: "older-readings" }),
    listTagPage: jest.fn()
  };
}

it("creates a reusable tag through the API without submitting a reading", async () => {
  const api = makeApi();
  jest.mocked(api.createTag).mockResolvedValue({
    id: tagId, name: "Before walk", archived_at: null,
    created_at: entry.created_at, updated_at: entry.updated_at
  });
  await expect(createGlucoseHistoryService(api).createTag("  Before   walk  ")).resolves.toEqual({
    id: tagId, name: "Before walk", usageCount: 0, recentUsageCount: 0
  });
  expect(api.createTag).toHaveBeenCalledWith("Before walk");
  expect(api.create).not.toHaveBeenCalled();
});

it("preserves canonical precision and resolves archived tag names across bounded pages", async () => {
  const api = makeApi();
  const signal = new AbortController().signal;
  jest.mocked(api.listTagPage)
    .mockResolvedValueOnce({ items: [], next_cursor: "older-tags" })
    .mockResolvedValueOnce({ items: [{ id: tagId, name: "Poor sleep", usage_count: 1, recent_usage_count: 1, archived_at: "2026-10-17T00:00:00Z", created_at: entry.created_at, updated_at: entry.updated_at }], next_cursor: "unused-page" });

  const result = await createGlucoseHistoryService(api).listPage("readings-cursor", signal);
  expect(result).toMatchObject({ nextCursor: "older-readings", measurements: [{ value: 112.125, unit: "mg/dL", tags: ["Poor sleep"] }] });
  expect(api.listEntries).toHaveBeenCalledWith({ cursor: "readings-cursor", signal });
  expect(api.listTagPage).toHaveBeenLastCalledWith({ cursor: "older-tags", includeArchived: true, signal });
  expect(api.listTagPage).toHaveBeenCalledTimes(2);
});

it("skips catalog requests for entries without tags", async () => {
  const api = makeApi();
  jest.mocked(api.listEntries).mockResolvedValue({ items: [{ ...entry, tag_ids: [] }], next_cursor: null });
  const page = await createGlucoseHistoryService(api).listPage();
  expect(page.measurements[0].tags).toEqual([]);
  expect(api.listTagPage).not.toHaveBeenCalled();
});

it("reports missing references instead of silently discarding historical tags", async () => {
  const api = makeApi();
  jest.mocked(api.listTagPage).mockResolvedValue({ items: [], next_cursor: null });
  await expect(createGlucoseHistoryService(api).listPage()).rejects.toThrow("Some measurement tags could not be loaded");
});

it("stops when the API repeats a tag cursor", async () => {
  const api = makeApi();
  jest.mocked(api.listTagPage).mockResolvedValue({ items: [], next_cursor: "repeated" });
  await expect(createGlucoseHistoryService(api).listPage()).rejects.toThrow("repeated tag cursor");
  expect(api.listTagPage).toHaveBeenCalledTimes(2);
});

it("ranks the complete active tag catalog using recent server counts independently of loaded history", async () => {
  const api = makeApi();
  const base = { archived_at: null, created_at: entry.created_at, updated_at: entry.updated_at };
  jest.mocked(api.listTagPage)
    .mockResolvedValueOnce({ items: [{ ...base, id: "a", name: "Alpha", usage_count: 100, recent_usage_count: 1 }], next_cursor: "next" })
    .mockResolvedValueOnce({ items: [
      { ...base, id: "b", name: "Beta", usage_count: 70, recent_usage_count: 70 },
      { ...base, id: "c", name: "Archived", archived_at: entry.created_at, usage_count: 100, recent_usage_count: 100 }
    ], next_cursor: null });
  await expect(createGlucoseHistoryService(api).listTags()).resolves.toEqual([
    { id: "b", name: "Beta", usageCount: 70, recentUsageCount: 70 },
    { id: "a", name: "Alpha", usageCount: 100, recentUsageCount: 1 }
  ]);
  expect(api.listEntries).not.toHaveBeenCalled();
});
