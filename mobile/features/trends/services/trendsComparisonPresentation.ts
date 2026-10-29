import { t } from "i18next";
import { getFormattingLanguage } from "../../../src/i18n/format";
import type { compareTrends, compareTrendsContexts } from "./trendsComparison";

type Comparison = ReturnType<typeof compareTrends>;
type Period = Pick<Comparison["previous"], "count" | "recordedDays">;

/** Select one presentation reason in priority order; never change qualification. */
export function getComparisonInfo(current: Period, comparison: Comparison) {
  const previous = comparison.previous;
  let explanation: string;
  if (previous.count === 0) explanation = t("trends:comparison.noPreviousExplanation");
  else if (current.count === 0) explanation = t("trends:comparison.noCurrentExplanation");
  else if (current.count < 3 && previous.count < 3) explanation = t("trends:comparison.fewBothExplanation");
  else if (previous.count < 3) explanation = t("trends:comparison.fewPrevious", { count: previous.count });
  else if (current.count < 3) explanation = t("trends:comparison.fewCurrent", { count: current.count });
  else if (comparison.level === 2 && Math.min(current.recordedDays, previous.recordedDays) < 3) explanation = t("trends:comparison.fewDaysExplanation");
  else if (current.count !== previous.count || comparison.timingDiffers || comparison.contextDiffers) explanation = t("trends:comparison.distributionExplanation");
  else if (comparison.level === 2) explanation = t("trends:comparison.limitedExplanation");
  else return null;
  return { label: t("trends:comparison.limitedLabel"), explanation };
}

export function getContextComparisonInfo(row: ReturnType<typeof compareTrendsContexts>[number]) {
  return getComparisonInfo(row.current, row);
}

/** One card-level explanation replaces repeated row-level limitation labels. */
export function getContextComparisonSummary(rows: ReturnType<typeof compareTrendsContexts>) {
  let explanation: string;
  if (rows.some((row) => row.current.count > 0 && (row.current.count < 3 || (row.previous.count > 0 && row.previous.count < 3)))) {
    explanation = t("trends:comparison.contextFewReadingsExplanation");
  } else if (rows.some((row) => row.level === 2 && Math.min(row.current.recordedDays, row.previous.recordedDays) < 3)) {
    explanation = t("trends:comparison.contextFewDaysExplanation");
  } else if (rows.some((row) => row.warning)) {
    explanation = t("trends:comparison.contextDistributionExplanation");
  } else if (rows.some((row) => row.level === 2)) {
    explanation = t("trends:comparison.contextLimitedExplanation");
  } else return null;
  return { label: t("trends:comparison.limitedLabel"), explanation };
}

export function getContextAveragesExplanation() {
  return t("trends:comparison.contextExplanation");
}

/** A full sentence for each combination of reading and recording-day plurals. */
export function getRecordingPeriodSummary(count: number, days: number, previousValue?: string) {
  const singleDay = new Intl.PluralRules(getFormattingLanguage()).select(days) === "one";
  if (previousValue !== undefined) {
    return singleDay ? t("trends:average.previousOneDay", { count, days, value: previousValue })
      : t("trends:average.previousOtherDays", { count, days, value: previousValue });
  }
  return singleDay ? t("trends:average.currentOneDay", { count, days })
    : t("trends:average.currentOtherDays", { count, days });
}
