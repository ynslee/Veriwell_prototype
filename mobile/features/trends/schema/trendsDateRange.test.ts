import { createTrendsDateRangeSchema, getTrendsDateRangeErrors } from "./trendsDateRange";
const schema = createTrendsDateRangeSchema(new Date(2026, 9, 19));

describe("Trends custom dates", () => {
  it.each(["", "2026-10-19", "31-04-2026", "29-02-2025"])("rejects invalid dates %s", (start) => {
    expect(schema.safeParse({ start, end: "19-10-2026" }).success).toBe(false);
  });
  it("requires an ordered range with no future dates and at most 100 inclusive days", () => {
    expect(schema.safeParse({ start: "19-10-2026", end: "18-10-2026" }).success).toBe(false);
    expect(schema.safeParse({ start: "19-10-2026", end: "20-10-2026" }).success).toBe(false);
    expect(schema.safeParse({ start: "12-07-2026", end: "19-10-2026" }).success).toBe(true);
    expect(schema.safeParse({ start: "11-07-2026", end: "19-10-2026" }).success).toBe(false);
    expect(schema.safeParse({ start: "29-02-2024", end: "01-03-2024" }).success).toBe(true);
    expect(schema.safeParse({ start: "19-10-2026", end: "19-10-2026" }).success).toBe(true);
  });
  it("maps errors to their fields, retaining the first error for each field", () => {
    expect(getTrendsDateRangeErrors(schema.safeParse({ start: "bad", end: "bad" }))).toEqual({ start: "Enter a valid date.", end: "Enter a valid date." });
    expect(getTrendsDateRangeErrors(schema.safeParse({ start: "01-01-2026", end: "20-10-2026" }))).toEqual({ end: "Future dates are not allowed." });
    expect(getTrendsDateRangeErrors(schema.safeParse({ start: "19-10-2026", end: "19-10-2026" }))).toEqual({});
  });
});
