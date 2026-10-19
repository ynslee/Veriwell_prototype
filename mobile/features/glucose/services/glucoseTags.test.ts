import { deleteLocalGlucoseTag, getGlucoseTagCatalog, getGlucoseTagOptions, renameLocalGlucoseTag, searchGlucoseTags, validateGlucoseTagName } from "./glucoseTags";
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
