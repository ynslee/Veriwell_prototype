import { createHistoryDateRangeSchema, historyDateRangeSchema } from "./historyDateRange";

const schema = createHistoryDateRangeSchema(new Date(2026, 9, 19, 0));

describe("History custom range validation", () => {
  it.each(["", "2026-10-19", "31-04-2026", "29-02-2025", "Today"])("rejects invalid date %s", (start) => {
    expect(schema.safeParse({ start, end: "19-10-2026" }).success).toBe(false);
  });
  it("requires ordered dates and allows a single day and leap dates", () => {
    expect(schema.safeParse({ start: "19-10-2026", end: "18-10-2026" }).success).toBe(false);
    expect(schema.safeParse({ start: "19-10-2026", end: "19-10-2026" }).success).toBe(true);
    expect(schema.safeParse({ start: "29-02-2024", end: "01-03-2024" }).success).toBe(true);
  });

  it.each([
    ["12-07-2026", "19-10-2026", true],
    ["11-07-2026", "19-10-2026", false],
    ["01-01-2024", "09-04-2024", true],
    ["01-01-2024", "10-04-2024", false],
    ["01-09-2025", "09-12-2025", true],
    ["01-09-2025", "10-12-2025", false]
  ])("limits %s through %s to 100 inclusive calendar days", (start, end, valid) => {
    const result = schema.safeParse({ start, end });
    expect(result.success).toBe(valid);
    if (!result.success) expect(result.error.issues[0].message).toBe("Choose a range of 100 days or fewer.");
  });

  it.each([
    { start: "20-10-2026", end: "20-10-2026" },
    { start: "19-10-2026", end: "20-10-2026" },
    { start: "20-10-2026", end: "19-10-2026" }
  ])("rejects future dates in either field: %o", (range) => {
    const result = schema.safeParse(range);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.every((issue) => issue.message === "Future dates are not allowed.")).toBe(true);
      for (const field of ["start", "end"] as const) {
        if (range[field] === "20-10-2026") expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(true);
      }
    }
  });

  it("updates today's boundary when the shared schema is reused after midnight", () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(new Date(2026, 9, 19, 23, 59));
      const range = { start: "20-10-2026", end: "20-10-2026" };
      expect(historyDateRangeSchema.safeParse(range).success).toBe(false);
      jest.setSystemTime(new Date(2026, 9, 20, 0, 0));
      expect(historyDateRangeSchema.safeParse(range).success).toBe(true);
    } finally { jest.useRealTimers(); }
  });
});
