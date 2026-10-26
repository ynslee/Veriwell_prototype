import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { getMeasurementDateTimeInputs } from "../../../utils/date";
import { getTrendsBounds, summarizeTrends, trendsDateOptions } from "../services/trends";
import { getTrendsDateRangeErrors, trendsDateRangeSchema } from "../schema/trendsDateRange";
import type { TrendsDateRangeErrors, TrendsHelpers, TrendsMeasurement, TrendsRange, TrendsUnit } from "../types";

export function useTrends(measurements: TrendsMeasurement[], unit: TrendsUnit, helpers: TrendsHelpers, changeUnit: (unit: TrendsUnit) => void) {
  const { timeFormat } = useTimePreferences();
  const [range, setRange] = useState<TrendsRange>({ kind: "Last 7 days" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [draft, setDraft] = useState({ start: "", end: "" });
  const [errors, setErrors] = useState<TrendsDateRangeErrors>({});
  const [calendarField, setCalendarField] = useState<"start" | "end" | null>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 60_000);
    const listener = AppState.addEventListener("change", (state) => { if (state === "active") refresh(); });
    return () => { clearInterval(timer); listener.remove(); };
  }, []);
  const year = now.getFullYear(), month = now.getMonth(), day = now.getDate();
  const bounds = useMemo(() => getTrendsBounds(range, new Date(year, month, day)), [range, year, month, day]);
  const { convertGlucose, formatGlucose, glucoseContextLabels } = helpers;
  const summary = useMemo(() => summarizeTrends(measurements, unit, bounds, { convertGlucose, formatGlucose, glucoseContextLabels }, timeFormat), [measurements, unit, bounds, convertGlucose, formatGlucose, glucoseContextLabels, timeFormat]);
  const selectedIndex = summary.points.findIndex((point) => point.id === selectedId);
  const selected = selectedIndex >= 0 ? summary.points[selectedIndex] : null;
  const changeDate = (field: "start" | "end", value: string) => { setDraft((previous) => ({ ...previous, [field]: value })); setErrors({}); };
  const selectRange = (next: TrendsRange) => { setRange(next); setSelectedId(null); };
  return {
    summary, bounds, unit, selected, selectedIndex, changeUnit,
    selectPoint: setSelectedId,
    previousPoint: () => setSelectedId(summary.points[selectedIndex < 0 ? summary.points.length - 1 : (selectedIndex - 1 + summary.points.length) % summary.points.length]?.id ?? null),
    nextPoint: () => setSelectedId(summary.points[(selectedIndex + 1) % summary.points.length]?.id ?? null),
    formatValue: (value: number | null) => value === null ? "—" : `${formatGlucose(value, unit)} ${unit}`,
    formatNumber: (value: number | null) => value === null ? "—" : formatGlucose(value, unit),
    broadenRange: () => selectRange({ kind: "Last 90 days" }),
    dateOptions: trendsDateOptions, range, menuOpen, rangeOpen, draft, errors, calendarField,
    dateLabel: range.kind === "Custom range" ? `${range.start} – ${range.end}` : range.kind,
    openMenu: () => setMenuOpen(true), closeMenu: () => setMenuOpen(false),
    selectDateOption: (kind: typeof trendsDateOptions[number]) => {
      setMenuOpen(false);
      if (kind === "Custom range") {
        const today = getMeasurementDateTimeInputs(new Date().toISOString()).date;
        setDraft(range.kind === "Custom range" ? { start: range.start, end: range.end } : { start: today, end: today });
        setErrors({}); setRangeOpen(true);
      } else selectRange({ kind });
    },
    changeDate, openCalendar: setCalendarField, closeCalendar: () => setCalendarField(null),
    selectCalendarDate: (value: string) => { if (calendarField) changeDate(calendarField, value); },
    cancelRange: () => { setRangeOpen(false); setCalendarField(null); setErrors({}); },
    applyRange: () => {
      const result = trendsDateRangeSchema.safeParse(draft);
      if (!result.success) {
        setErrors(getTrendsDateRangeErrors(result)); return;
      }
      selectRange({ kind: "Custom range", ...result.data }); setRangeOpen(false);
    }
  };
}
export type TrendsView = ReturnType<typeof useTrends>;
