export type GlucoseContext =
  | "before_meal"
  | "after_meal"
  | "bedtime"
  | "exercise"
  | "other"
  | "random" // Legacy records remain readable.
  | "fasting"
  | "before_sleep";

export type GlucoseTrend = "soaring_high" | "relatively_high" | "about_same" | "relatively_low" | "soaring_down";

export type GlucoseSource = "manual" | "device";

export type GlucoseUnit = "mmol/L" | "mg/dL";

export interface GlucoseMeasurement {
  id: string;
  value: number;
  unit: GlucoseUnit;
  context: GlucoseContext;
  measuredAt: string;
  note?: string;
  trend?: GlucoseTrend;
  trendSource?: "server" | "user";
  tags?: string[];
  source: GlucoseSource;
  createdAt: string;
  updatedAt: string;
}


export type NewGlucoseMeasurement = Omit<GlucoseMeasurement, "id" | "createdAt" | "updatedAt">;
export type GlucoseMeasurementChanges = Partial<Pick<GlucoseMeasurement,
  "value" | "unit" | "context" | "measuredAt" | "note" | "trend" | "trendSource" | "tags"
>>;

// Persist and send targets in one canonical unit, regardless of display preference.
export interface GlucoseTarget {
  low: number;
  high: number;
  unit: "mg/dL";
}

export interface GlucoseRecommendation {
  id: string;
  target: GlucoseTarget;
  isDemo: boolean;
}

export interface GlucoseSettings {
  version: 1;
  preferredUnit: GlucoseUnit;
  target: GlucoseTarget;
  targetSource: "recommended" | "user";
  recommendationId: string;
  updatedAt: string | null;
}

export interface GlucoseTrendRequest {
  measurementId: string;
  value: number;
  unit: GlucoseUnit;
  measuredAt: string;
  dayStartAt: string;
  timeZone: string;
}

export interface GlucoseTrendSuggestion {
  trend: GlucoseTrend | null;
  comparedMeasurementId?: string;
  comparedMeasuredAt?: string;
}

/** Frontend-only tag library for the current app session. */
export interface GlucoseTag {
  id: string;
  name: string;
}

export interface GlucoseTagOption extends GlucoseTag {
  usageCount: number;
  recentUsageCount: number;
}

export interface GlucoseFormDraft {
  valueInput: string;
  unit: GlucoseUnit;
  context: GlucoseContext | null;
  dateInput: string;
  timeInput: string;
  noteInput: string;
  tags: string[];
}

export type GlucoseFormErrors = Partial<Record<keyof GlucoseFormDraft, string>>;
