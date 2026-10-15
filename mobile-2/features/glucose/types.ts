export type GlucoseContext =
  | "fasting"
  | "before_meal"
  | "after_meal"
  | "bedtime"
  | "other";

export type GlucoseUnit = "mmol/L" | "mg/dL";

export interface GlucoseMeasurement {
  id: string;
  value: number;
  unit: GlucoseUnit;
  context: GlucoseContext;
  measuredAt: string;
}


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
