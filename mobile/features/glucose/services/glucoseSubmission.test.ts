import { GlucoseApiError, type GlucoseEntriesApi } from "../api/glucoseEntriesApi";
import type { GlucoseEntryResponse, GlucoseTagResponse } from "../schemas/glucoseApi";
import { createGlucoseSubmissionService } from "./glucoseSubmission";

const tag: GlucoseTagResponse = {
  id: "313e9745-d2e8-4e70-8ddd-d7704d03b3c2",
  name: "Poor sleep",
  archived_at: null,
  created_at: "2026-10-16T05:30:00Z",
  updated_at: "2026-10-16T05:30:00Z"
};
const saved: GlucoseEntryResponse = {
  id: "c124bca0-59fd-4685-8a78-99fd8dd3f100",
  value: 99.9,
  unit: "mg/dL",
  measured_at: "2026-10-16T05:30:00Z",
  context: "after_meal",
  note: "Poor sleep",
  source: "manual",
  tag_ids: [tag.id],
  created_at: "2026-10-16T05:35:00Z",
  updated_at: "2026-10-16T05:35:00Z"
};

function makeApi(overrides: Partial<GlucoseEntriesApi> = {}): GlucoseEntriesApi {
  return {
    listTags: jest.fn().mockResolvedValue([tag]),
    listEntries: jest.fn(),
    listTagPage: jest.fn(),
    createTag: jest.fn(),
    create: jest.fn().mockResolvedValue(saved),
    updateEntry: jest.fn().mockResolvedValue(saved),
    deleteEntry: jest.fn().mockResolvedValue(undefined),
    ...overrides
  };
}

const measurement = {
  value: 5.55,
  unit: "mmol/L" as const,
  measuredAt: "2026-10-16T05:30:00Z",
  context: "after_meal" as const,
  note: "Poor sleep",
  source: "manual" as const,
  tags: [" poor  sleep "]
};
const existingMeasurement = {
  ...measurement,
  id: saved.id,
  createdAt: saved.created_at,
  updatedAt: saved.updated_at
};

describe("glucose submission service", () => {
  it("reuses server tags and maps the successful response to the app model", async () => {
    const api = makeApi();
    const service = createGlucoseSubmissionService(api);

    await expect(service.submit(measurement)).resolves.toMatchObject({
      ...measurement,
      value: saved.value,
      unit: saved.unit,
      id: saved.id,
      measuredAt: saved.measured_at,
      tags: [tag.name],
      createdAt: saved.created_at,
      updatedAt: saved.updated_at
    });
    expect(api.createTag).not.toHaveBeenCalled();
    expect(api.create).toHaveBeenCalledWith({
      value: 5.55,
      unit: "mmol/L",
      measured_at: measurement.measuredAt,
      context: "after_meal",
      note: "Poor sleep",
      source: "manual",
      tag_ids: [tag.id]
    });
  });

  it("creates missing reusable tags before posting the glucose entry", async () => {
    const createTag = jest.fn().mockResolvedValue(tag);
    const create = jest.fn().mockResolvedValue(saved);
    const api = makeApi({ listTags: jest.fn().mockResolvedValue([]), createTag, create });
    await createGlucoseSubmissionService(api).submit(measurement);
    expect(api.createTag).toHaveBeenCalledWith("poor sleep");
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ tag_ids: [tag.id] }));
    expect(createTag.mock.invocationCallOrder[0]).toBeLessThan(create.mock.invocationCallOrder[0]!);
  });

  it("re-reads tags after a concurrent normalized-name conflict", async () => {
    const conflict = new GlucoseApiError("http", "Already exists", { status: 409, code: "TAG_ALREADY_EXISTS" });
    const api = makeApi({
      listTags: jest.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([tag]),
      createTag: jest.fn().mockRejectedValue(conflict)
    });
    await createGlucoseSubmissionService(api).submit(measurement);
    expect(api.listTags).toHaveBeenCalledTimes(2);
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ tag_ids: [tag.id] }));
  });

  it("does not create the entry when tag creation fails", async () => {
    const api = makeApi({
      listTags: jest.fn().mockResolvedValue([]),
      createTag: jest.fn().mockRejectedValue(new Error("Tag service unavailable"))
    });
    await expect(createGlucoseSubmissionService(api).submit(measurement)).rejects.toThrow("Tag service unavailable");
    expect(api.create).not.toHaveBeenCalled();
  });

  it("validates the entry before making tag mutations", async () => {
    const api = makeApi({ listTags: jest.fn(), createTag: jest.fn() });
    await expect(createGlucoseSubmissionService(api).submit({ ...measurement, value: 5.555 })).rejects.toThrow();
    expect(api.listTags).not.toHaveBeenCalled();
    expect(api.createTag).not.toHaveBeenCalled();
  });

  it("updates an existing manual entry with resolved tag IDs and server timestamps", async () => {
    const updated = { ...saved, value: 108, updated_at: "2026-10-17T05:35:00Z" };
    const updateEntry = jest.fn().mockResolvedValue(updated);
    const api = makeApi({ updateEntry });
    const result = await createGlucoseSubmissionService(api).update(existingMeasurement, { value: 6, unit: "mmol/L" });

    expect(updateEntry).toHaveBeenCalledWith(saved.id, {
      value: 6,
      unit: "mmol/L",
      measured_at: existingMeasurement.measuredAt,
      context: existingMeasurement.context,
      note: existingMeasurement.note,
      source: "manual",
      tag_ids: [tag.id]
    });
    expect(result).toMatchObject({ id: saved.id, value: 108, unit: "mg/dL", tags: [tag.name], updatedAt: updated.updated_at });
  });

  it("deletes only manual entries", async () => {
    const deleteEntry = jest.fn().mockResolvedValue(undefined);
    const service = createGlucoseSubmissionService(makeApi({ deleteEntry }));
    await expect(service.remove(existingMeasurement)).resolves.toBeUndefined();
    expect(deleteEntry).toHaveBeenCalledWith(saved.id);

    await expect(service.remove({ ...existingMeasurement, source: "device" })).rejects.toThrow("Device-sourced glucose readings cannot be deleted");
    expect(deleteEntry).toHaveBeenCalledTimes(1);
  });
});
