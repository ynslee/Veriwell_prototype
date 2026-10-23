import { z } from "zod";
import { buildMeasuredAt } from "../../../utils/date";
import { localDayNumber } from "../services/trends";
import type { TrendsDateRangeErrors } from "../types";

export function createTrendsDateRangeSchema(now?: Date) {
  return z.object({ start: z.string(), end: z.string() }).superRefine((range, ctx) => {
    const parse = (value: string) => /^\d{2}-\d{2}-\d{4}$/.test(value) ? buildMeasuredAt(value, "12:00") : null;
    const start = parse(range.start), end = parse(range.end);
    const today = localDayNumber(now ?? new Date());
    for (const [field, value] of [["start", start], ["end", end]] as const) {
      if (!value) ctx.addIssue({ code: "custom", path: [field], message: "Enter a valid date." });
      else if (localDayNumber(new Date(value)) > today) ctx.addIssue({ code: "custom", path: [field], message: "Future dates are not allowed." });
    }
    if (start && end && new Date(start) > new Date(end)) ctx.addIssue({ code: "custom", path: ["end"], message: "End date must be on or after start date." });
    else if (start && end && localDayNumber(new Date(end)) - localDayNumber(new Date(start)) + 1 > 100) ctx.addIssue({ code: "custom", path: ["end"], message: "Choose a range of 100 days or fewer." });
  });
}
export const trendsDateRangeSchema = createTrendsDateRangeSchema();

export function getTrendsDateRangeErrors(result: ReturnType<typeof trendsDateRangeSchema.safeParse>): TrendsDateRangeErrors {
  const errors: TrendsDateRangeErrors = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0];
      if ((field === "start" || field === "end") && !errors[field]) errors[field] = issue.message;
    }
  }
  return errors;
}
