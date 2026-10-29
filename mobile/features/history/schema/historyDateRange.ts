import { t } from "i18next";
import { z } from "zod";
import { buildMeasuredAt } from "../../../utils/date";

// Compare local calendar dates without counting daylight-saving hours.
const calendarDay = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

export function createHistoryDateRangeSchema(now?: Date) {
  return z.object({ start: z.string(), end: z.string() }).superRefine((range, ctx) => {
    const parse = (value: string) => /^\d{2}-\d{2}-\d{4}$/.test(value) ? buildMeasuredAt(value, "12:00") : null;
    const start = parse(range.start);
    const end = parse(range.end);
    if (!start) ctx.addIssue({ code: "custom", path: ["start"], message: t("common:dateValidation.invalidDate") });
    if (!end) ctx.addIssue({ code: "custom", path: ["end"], message: t("common:dateValidation.invalidDate") });
    const today = calendarDay(now ?? new Date());
    const startDay = start ? calendarDay(new Date(start)) : null;
    const endDay = end ? calendarDay(new Date(end)) : null;
    if (startDay !== null && startDay > today) ctx.addIssue({ code: "custom", path: ["start"], message: t("common:dateValidation.futureDate") });
    if (endDay !== null && endDay > today) ctx.addIssue({ code: "custom", path: ["end"], message: t("common:dateValidation.futureDate") });
    if (startDay === null || endDay === null || startDay > today || endDay > today) return;
    if (startDay > endDay) {
      ctx.addIssue({ code: "custom", path: ["end"], message: t("common:dateValidation.reversedRange") });
    } else if (endDay - startDay + 1 > 100) {
      ctx.addIssue({ code: "custom", path: ["end"], message: t("common:dateValidation.rangeTooLong") });
    }
  });
}

// Resolve today's local date on each validation, including after midnight.
export const historyDateRangeSchema = createHistoryDateRangeSchema();
