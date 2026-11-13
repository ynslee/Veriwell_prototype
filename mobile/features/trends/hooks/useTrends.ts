import { t } from "i18next";
import { useTrendsData } from "./useTrendsData";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { getContextAveragesExplanation, getRecordingPeriodSummary, getComparisonInfo, getContextComparisonSummary } from "../services/trendsComparisonPresentation";
import { compareTrends, compareTrendsContexts, getPreviousTrendsBounds } from "../services/trendsComparison";
import { getTrendsScale } from "../services/trendsScale";
import { useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { getMeasurementDateTimeInputs } from "../../../utils/date";
import { getTrendsBounds, summarizeTrends, trendsDateOptions, trendsDateOptionKeys } from "../services/trends";
import { getTrendsDateRangeErrors, trendsDateRangeSchema } from "../schema/trendsDateRange";
import type { TrendsDateRangeErrors, TrendsHelpers, TrendsRange, TrendsUnit } from "../types";

export function useTrends(unit: TrendsUnit, helpers: TrendsHelpers) {
  const { timeFormat, language } = useTimePreferences();
  const [contextComparisonEnabled, setContextComparisonEnabled] = useState(true);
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
  const source = useTrendsData(bounds);
  const { measurements } = source;
  const { convertGlucose, formatGlucose, glucoseContextLabels } = helpers;
  const summary = useMemo(() => summarizeTrends(measurements, unit, bounds, { convertGlucose, formatGlucose, glucoseContextLabels }, timeFormat, language), [measurements, unit, bounds, convertGlucose, formatGlucose, glucoseContextLabels, timeFormat, language]);
  const previous = useMemo(() => summarizeTrends(measurements, unit, bounds ? getPreviousTrendsBounds(bounds) : null, { convertGlucose, formatGlucose, glucoseContextLabels }, timeFormat, language), [measurements, unit, bounds, convertGlucose, formatGlucose, glucoseContextLabels, timeFormat, language]);
  const comparison = useMemo(() => compareTrends(summary, previous), [summary, previous]);
  const comparisonInfo = useMemo(() => getComparisonInfo(summary, comparison), [summary, comparison]);
  const contextComparisons = useMemo(() => compareTrendsContexts(summary, previous), [summary, previous]);
  const contextComparisonSummary = useMemo(() => getContextComparisonSummary(contextComparisons), [contextComparisons]);
  const scale = useMemo(() => getTrendsScale(summary.points, unit), [summary.points, unit]);
  const [scaleNotice, setScaleNotice] = useState({ start: bounds?.start, end: bounds?.end, unit, ...scale, visible: false });
  if (scaleNotice.start !== bounds?.start || scaleNotice.end !== bounds?.end || scaleNotice.unit !== unit || scaleNotice.minimum !== scale.minimum || scaleNotice.maximum !== scale.maximum) {
    const changedRange = scaleNotice.start !== bounds?.start || scaleNotice.end !== bounds?.end;
    const changedScale = scaleNotice.minimum !== scale.minimum || scaleNotice.maximum !== scale.maximum;
    setScaleNotice({ start: bounds?.start, end: bounds?.end, unit, ...scale, visible: changedRange && changedScale && scaleNotice.unit === unit });
  }
  useEffect(() => {
    if (!scaleNotice.visible) return;
    const timer = setTimeout(() => setScaleNotice((notice) => ({ ...notice, visible: false })), 3000);
    return () => clearTimeout(timer);
  }, [scaleNotice]);
  const selectedIndex = summary.points.findIndex((point) => point.id === selectedId);
  const selected = selectedIndex >= 0 ? summary.points[selectedIndex] : null;
  // Reset during render so removed IDs cannot reopen if the reading returns later.
  if (selectedId && selectedIndex < 0) setSelectedId(null);
  const changeDate = (field: "start" | "end", value: string) => { setDraft((previous) => ({ ...previous, [field]: value })); setErrors({}); };
  const selectRange = (next: TrendsRange) => { setRange(next); setSelectedId(null); };
  function formatDifference(difference: number | null, includePeriod = true) {
    if (difference === null) return null;
    if (formatGlucose(Math.abs(difference), unit) === formatGlucose(0, unit)) return includePeriod ? t("trends:comparison.noChangeWithPeriod") : t("trends:comparison.noChange");
    const value = formatGlucose(Math.abs(difference), unit);
    if (includePeriod) return difference < 0 ? t("trends:comparison.lowerWithPeriod", { value, unit }) : t("trends:comparison.higherWithPeriod", { value, unit });
    return difference < 0 ? t("trends:comparison.lower", { value, unit }) : t("trends:comparison.higher", { value, unit });
  }
  return {
    source, isDemo: source.isDemo, summary, bounds, unit, selected, selectedIndex, comparison, contextComparisons, contextComparisonSummary, contextComparisonEnabled, setContextComparisonEnabled, scale, scaleAdjusted: scaleNotice.visible,
    selectPoint: (id: string) => setSelectedId((previous) => previous === id ? null : id),
    clearSelection: () => setSelectedId(null),
    comparisonText: formatDifference(comparison.difference),
    currentPeriodSummary: getRecordingPeriodSummary(summary.count, summary.recordedDays),
    previousPeriodSummary: getRecordingPeriodSummary(previous.count, previous.recordedDays, previous.average === null ? "—" : `${formatGlucose(previous.average, unit)} ${unit}`),
    formatDifference, contextAveragesExplanation: getContextAveragesExplanation(),
    comparisonInfo,
    previousPoint: () => setSelectedId(summary.points[selectedIndex < 0 ? summary.points.length - 1 : (selectedIndex - 1 + summary.points.length) % summary.points.length]?.id ?? null),
    nextPoint: () => setSelectedId(summary.points[(selectedIndex + 1) % summary.points.length]?.id ?? null),
    formatValue: (value: number | null) => value === null ? "—" : `${formatGlucose(value, unit)} ${unit}`,
    formatNumber: (value: number | null) => value === null ? "—" : formatGlucose(value, unit),
    broadenRange: () => selectRange({ kind: "Last 90 days" }),
    dateOptions: trendsDateOptions.map((value) => ({ value, label: t(trendsDateOptionKeys[value]) })), range, menuOpen, rangeOpen, draft, errors, calendarField,
    dateLabel: range.kind === "Custom range" ? t("trends:filters.customRangeLabel", { start: range.start, end: range.end }) : t(trendsDateOptionKeys[range.kind]),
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
