export type TrendsUnit = "mg/dL" | "mmol/L";
export type TrendsPreset = "Last 7 days" | "Last 14 days" | "Last 30 days" | "Last 90 days";
export type TrendsRange = { kind: TrendsPreset } | { kind: "Custom range"; start: string; end: string };
export type TrendsDateRangeErrors = Partial<Record<"start" | "end", string>>;
export interface TrendsMeasurement {
  id: string;
  value: number;
  unit: TrendsUnit;
  measuredAt: string;
  context?: string | null;
}
export interface TrendsHelpers {
  convertGlucose: (value: number, from: TrendsUnit, to: TrendsUnit) => number;
  formatGlucose: (value: number, unit: TrendsUnit) => string;
  glucoseContextLabels: Record<string, string>;
}
export interface TrendPoint {
  id: string;
  value: number;
  timestamp: number;
  dateTime: string;
  contextLabel: string | null;
  contextKey?: string | null;
}
export interface TrendsBounds { start: number; end: number; days: number }
export interface ContextSummary { label: string; average: number; count: number }
export interface TrendsSummary {
  points: TrendPoint[];
  average: number | null;
  minimum: number | null;
  maximum: number | null;
  count: number;
  contexts: ContextSummary[];
  recordedDays: number;
  days: number;
  measurementsPerDay: number | null;
}
