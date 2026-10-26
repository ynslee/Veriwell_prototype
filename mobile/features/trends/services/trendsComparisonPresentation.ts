import type { compareTrends, compareTrendsContexts } from "./trendsComparison";

type Comparison = ReturnType<typeof compareTrends>;
type Period = Pick<Comparison["previous"], "count" | "recordedDays">;

/** Select one presentation reason in priority order; never change qualification. */
export function getComparisonInfo(current: Period, comparison: Comparison) {
  const previous = comparison.previous;
  let explanation: string;
  if (previous.count === 0) explanation = "No previous-period readings are available.";
  else if (current.count === 0) explanation = "No current-period readings are available.";
  else if (current.count < 3 && previous.count < 3) explanation = "One or both periods have too few readings for a meaningful comparison.";
  else if (previous.count < 3) explanation = `The previous period has only ${previous.count === 1 ? "one reading" : "two readings"}, so there isn't enough data for a meaningful comparison.`;
  else if (current.count < 3) explanation = `The current period has only ${current.count === 1 ? "one reading" : "two readings"}, so there isn't enough data for a meaningful comparison.`;
  else if (comparison.level === 2 && Math.min(current.recordedDays, previous.recordedDays) < 3) explanation = "Readings were recorded across too few days to assess a consistent pattern.";
  else if (current.count !== previous.count || comparison.timingDiffers || comparison.contextDiffers) explanation = "The number or timing of readings differs between periods, so the averages may not be directly comparable.";
  else if (comparison.level === 2) explanation = "Limited data may affect this comparison.";
  else return null;
  return { label: "Limited comparison", explanation };
}

export function getContextComparisonInfo(row: ReturnType<typeof compareTrendsContexts>[number]) {
  return getComparisonInfo(row.current, row);
}

/** One card-level explanation replaces repeated row-level limitation labels. */
export function getContextComparisonSummary(rows: ReturnType<typeof compareTrendsContexts>) {
  let explanation: string;
  if (rows.some((row) => row.current.count > 0 && (row.current.count < 3 || (row.previous.count > 0 && row.previous.count < 3)))) {
    explanation = "Limited data for comparison. More readings across different days are needed to identify a consistent pattern.";
  } else if (rows.some((row) => row.level === 2 && Math.min(row.current.recordedDays, row.previous.recordedDays) < 3)) {
    explanation = "Readings in one or more contexts were recorded across too few days to assess a consistent pattern.";
  } else if (rows.some((row) => row.warning)) {
    explanation = "The number or timing of readings differs between periods in one or more contexts, so those averages may not be directly comparable.";
  } else if (rows.some((row) => row.level === 2)) {
    explanation = "Limited data may affect comparisons in one or more contexts.";
  } else return null;
  return { label: "Limited comparison", explanation };
}

export const contextAveragesExplanation = "These averages describe recorded measurements, not overall glucose control. Comparisons may be less informative when few readings are available.";
