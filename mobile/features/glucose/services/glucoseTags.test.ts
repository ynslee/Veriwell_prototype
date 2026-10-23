import { deleteLocalGlucoseTag, filterGlucoseTagOptions, getGlucoseTagCatalog, getGlucoseTagOptions, renameLocalGlucoseTag, searchGlucoseTags, sortGlucoseTagOptions, validateGlucoseTagName } from "./glucoseTags";
import { createGlucoseMeasurement } from "./glucose";

describe("glucose tag catalog and search", () => {
  it("reuses labels on existing readings and retains selected labels without duplicates", () => {
    const reading = createGlucoseMeasurement({ value: 6.2, unit: "mmol/L", context: "other", source: "manual", measuredAt: "2025-06-12T10:00:00Z", tags: ["Morning run", "sick"] }, "test");
    const catalog = getGlucoseTagCatalog([reading], ["Personal label", "morning run"]);
    expect(catalog.filter((tag) => tag.toLowerCase() === "sick")).toEqual(["Sick"]);
    expect(catalog.filter((tag) => tag.toLowerCase() === "morning run")).toEqual(["Morning run"]);
    expect(catalog).toContain("Personal label");
  });
  it("matches partial labels without case sensitivity and trims the query", () => {
    expect(searchGlucoseTags(["Insulin", "Stressed", "Medication"], "  STRe  ")).toEqual(["Stressed"]);
    expect(searchGlucoseTags(["Insulin", "Medication"], "xyz")).toEqual([]);
    expect(searchGlucoseTags(["Insulin", "Medication"], "  ")).toEqual(["Insulin", "Medication"]);
  });
});


describe("local tag management rules", () => {
  const tags = [{ id: "walk", name: "Before walk" }, { id: "sick", name: "Sick" }];
  const record = createGlucoseMeasurement({ value: 6.234, unit: "mmol/L", context: "exercise", source: "manual", measuredAt: "2025-06-12T10:00:00Z", tags: ["before walk"] }, "reading");

  it("normalizes names and rejects empty, long, and duplicate names", () => {
    expect(validateGlucoseTagName("  After   walk  ", tags)).toBe("After walk");
    expect(() => validateGlucoseTagName(" ", tags)).toThrow("Enter a tag name");
    expect(() => validateGlucoseTagName("x".repeat(41), tags)).toThrow("40 characters");
    expect(() => validateGlucoseTagName("  BEFORE   WALK ", tags)).toThrow("already have");
    expect(validateGlucoseTagName("Before walk", tags, "walk")).toBe("Before walk");
  });

  it("renames all matching saved associations while preserving identity and measurement data", () => {
    const now = new Date("2026-10-16T12:00:00Z");
    const renamed = renameLocalGlucoseTag(tags, [record], "walk", "Morning walk", now);
    expect(renamed.tag).toEqual({ id: "walk", name: "Morning walk" });
    expect(renamed.measurements[0]).toEqual({ ...record, tags: ["Morning walk"], updatedAt: now.toISOString() });
    expect(record.tags).toEqual(["before walk"]);
    expect(getGlucoseTagOptions(renamed.tags, renamed.measurements)[0].usageCount).toBe(1);
  });

  it.each(["After-walk", "After_walk", "Walk!", "#tag", "Walk/run", "Walk🙂", "Walk."])("rejects special characters in %s", (name) => {
    expect(() => validateGlucoseTagName(name, tags)).toThrow("Special characters are not allowed");
  });

  it.each(["After walk 2", "Kävely", "운동 후", "Cafe\u0301"])("allows letters, numbers, and spaces in %s", (name) => {
    expect(validateGlucoseTagName(name, tags)).toBe(name.normalize("NFKC"));
  });

  it("rechecks actual usage at deletion and permits only unused tags", () => {
    expect(() => deleteLocalGlucoseTag(tags, [record], "walk")).toThrow("used in 1 saved reading");
    expect(deleteLocalGlucoseTag(tags, [record], "sick")).toEqual([tags[0]]);
    expect(deleteLocalGlucoseTag(tags, [], "walk")).toEqual([tags[1]]);
    expect(() => deleteLocalGlucoseTag(tags, [], "missing")).toThrow("no longer available");
  });
});

it("ranks tags by seven-day usage, alphabetically breaks ties, and retains ranking in search", () => {
  const tags = [
    { id: "unused", name: "A unused", usageCount: 100, recentUsageCount: 0 },
    { id: "z", name: "Z walk", usageCount: 2, recentUsageCount: 2 },
    { id: "a", name: "A walk", usageCount: 2, recentUsageCount: 2 },
    { id: "frequent", name: "Frequent", usageCount: 10, recentUsageCount: 10 }
  ];
  const sorted = sortGlucoseTagOptions(tags);
  expect(sorted.map(tag => tag.id)).toEqual(["frequent", "a", "z", "unused"]);
  expect(filterGlucoseTagOptions(sorted, "walk").map(tag => tag.id)).toEqual(["a", "z"]);
  expect(tags[0].id).toBe("unused");
});

it("counts each saved reading once and reranks when associations change", () => {
  const tags = [{ id: "a", name: "Alpha" }, { id: "b", name: "Beta" }];
  const reading = createGlucoseMeasurement({ value: 100, unit: "mg/dL", context: "other", source: "manual", measuredAt: "2026-10-16T08:30:00Z" }, "reading");
  expect(getGlucoseTagOptions(tags, [{ ...reading, tags: ["Beta", "beta"] }], new Date("2026-10-17T00:00:00Z"))).toEqual([
    { ...tags[1], usageCount: 1, recentUsageCount: 1 }, { ...tags[0], usageCount: 0, recentUsageCount: 0 }
  ]);
  expect(getGlucoseTagOptions(tags, []).map(tag => tag.id)).toEqual(["a", "b"]);
});

it("uses measurement time within the rolling seven-day window, retaining lifetime counts", () => {
  const now = new Date("2026-10-23T12:00:00Z");
  const reading = createGlucoseMeasurement({ value: 100, unit: "mg/dL", context: "other", source: "manual", measuredAt: now.toISOString() }, "base", now);
  const records = [
    { ...reading, id: "old", measuredAt: "2026-10-16T11:59:59.999Z", tags: ["Old favorite"] },
    { ...reading, id: "cutoff", measuredAt: "2026-10-16T12:00:00Z", tags: ["Recent"] },
    { ...reading, id: "now", measuredAt: now.toISOString(), tags: ["Recent"] },
    { ...reading, id: "future", measuredAt: "2026-10-23T12:00:00.001Z", tags: ["Old favorite"] }
  ];
  expect(getGlucoseTagOptions([{ id: "old", name: "Old favorite" }, { id: "new", name: "Recent" }], records, now)).toEqual([
    { id: "new", name: "Recent", usageCount: 2, recentUsageCount: 2 },
    { id: "old", name: "Old favorite", usageCount: 2, recentUsageCount: 0 }
  ]);
});
