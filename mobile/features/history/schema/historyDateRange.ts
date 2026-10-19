import { z } from "zod";
import { buildMeasuredAt } from "../../../utils/date";

// Compare local calendar dates without counting daylight-saving hours.
const calendarDay = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

export function createHistoryDateRangeSchema(now?: Date) {
  return z.object({ start: z.string(), end: z.string() }).superRefine((range, ctx) => {
    const parse = (value: string) => /^\d{2}-\d{2}-\d{4}$/.test(value) ? buildMeasuredAt(value, "12:00") : null;
    const start = parse(range.start);
    const end = parse(range.end);
    if (!start) ctx.addIssue({ code: "custom", path: ["start"], message: "Enter a valid date." });
    if (!end) ctx.addIssue({ code: "custom", path: ["end"], message: "Enter a valid date." });
    const today = calendarDay(now ?? new Date());
    const startDay = start ? calendarDay(new Date(start)) : null;
    const endDay = end ? calendarDay(new Date(end)) : null;
    if (startDay !== null && startDay > today) ctx.addIssue({ code: "custom", path: ["start"], message: "Future dates are not allowed." });
    if (endDay !== null && endDay > today) ctx.addIssue({ code: "custom", path: ["end"], message: "Future dates are not allowed." });
    if (startDay === null || endDay === null || startDay > today || endDay > today) return;
    if (startDay > endDay) {
      ctx.addIssue({ code: "custom", path: ["end"], message: "End date must be on or after start date." });
    } else if (endDay - startDay + 1 > 100) {
      ctx.addIssue({ code: "custom", path: ["end"], message: "Choose a range of 100 days or fewer." });
    }
  });
}

// Resolve today's local date on each validation, including after midnight.
export const historyDateRangeSchema = createHistoryDateRangeSchema();
