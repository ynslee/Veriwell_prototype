import type { GlucoseContext, GlucoseMeasurement } from "../types/glucose";

export const glucoseContextLabels: Record<GlucoseContext, string> = {
  fasting: "Fasting",
  before_meal: "Before meal",
  after_meal: "After meal",
  bedtime: "Bedtime",
  other: "Other"
};

export const glucoseContextOptions: GlucoseContext[] = [
  "fasting",
  "before_meal",
  "after_meal",
  "bedtime",
  "other"
];

export function sortMeasurements(
  measurements: GlucoseMeasurement[]
): GlucoseMeasurement[] {
  return [...measurements].sort(
    (first, second) =>
      new Date(second.measuredAt).getTime() - new Date(first.measuredAt).getTime()
  );
}
