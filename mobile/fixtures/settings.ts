import type { GlucoseRecommendation } from "../features/glucose/types";

// Default suggestion for the optional target editor in Care settings.
export const demoGlucoseRecommendation: GlucoseRecommendation = {
  id: "prototype-default-v1",
  target: { low: 70, high: 180, unit: "mg/dL" },
  isDemo: true
};
