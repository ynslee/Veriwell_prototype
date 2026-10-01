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

