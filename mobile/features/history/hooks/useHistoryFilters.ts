import { t } from "i18next";
import { useState } from "react";
import { getHistoryGroups, historyCategories, historyDateOptions, historyCategoryKeys, historyDateOptionKeys } from "../services/history";
import { getMeasurementDateTimeInputs } from "../../../utils/date";
import { historyDateRangeSchema } from "../schema/historyDateRange";
import type { HistoryCategory, HistoryDateFilter, HistoryDateOption, HistoryRecord } from "../types";

export function useHistoryFilters<T extends HistoryRecord>(records: T[]) {
  const [category, setCategory] = useState<HistoryCategory>("All");
  const [dateFilter, setDateFilter] = useState<HistoryDateFilter>({ kind: "Today" });
  const [menuOpen, setMenuOpen] = useState(false);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [draft, setDraft] = useState({ start: "", end: "" });
  const [errors, setErrors] = useState<{ start?: string; end?: string }>({});
  const [calendarField, setCalendarField] = useState<"start" | "end" | null>(null);
  const changeDate = (field: "start" | "end", value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors({});
  };
  return {
    category, categories: historyCategories.map((value) => ({ value, label: t(historyCategoryKeys[value]) })), changeCategory: setCategory,
    dateOptions: historyDateOptions.map((value) => ({ value, label: t(historyDateOptionKeys[value]) })), menuOpen, rangeOpen, draft, errors, calendarField,
    dateLabel: dateFilter.kind === "Custom range" ? t("history:filters.customRangeLabel", { start: dateFilter.start, end: dateFilter.end }) : t(historyDateOptionKeys[dateFilter.kind]),
    selectedDateOption: dateFilter.kind,
    groups: getHistoryGroups(records, category, dateFilter),
    openMenu: () => setMenuOpen(true), closeMenu: () => setMenuOpen(false),
    selectDateOption: (kind: HistoryDateOption) => {
      setMenuOpen(false);
      if (kind === "Custom range") {
        const today = getMeasurementDateTimeInputs(new Date().toISOString()).date;
        setDraft(dateFilter.kind === "Custom range" ? { start: dateFilter.start, end: dateFilter.end } : { start: today, end: today });
        setErrors({});
        setRangeOpen(true);
      } else setDateFilter({ kind });
    },
    changeDate, openCalendar: setCalendarField, closeCalendar: () => setCalendarField(null),
    selectCalendarDate: (value: string) => { if (calendarField) changeDate(calendarField, value); },
    cancelRange: () => { setRangeOpen(false); setCalendarField(null); setErrors({}); },
    applyRange: () => {
      const result = historyDateRangeSchema.safeParse(draft);
      if (!result.success) {
        const next: { start?: string; end?: string } = {};
        for (const issue of result.error.issues) next[issue.path[0] as "start" | "end"] = issue.message;
        setErrors(next);
        return;
      }
      setDateFilter({ kind: "Custom range", start: draft.start.trim(), end: draft.end.trim() });
      setRangeOpen(false);
    }
  };
}

export type HistoryFiltersView = ReturnType<typeof useHistoryFilters>;
