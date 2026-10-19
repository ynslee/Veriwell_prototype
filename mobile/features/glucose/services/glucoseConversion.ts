import type { GlucoseUnit } from "../types";

const mgDlPerMmolL = 18;

export function convertGlucose(value: number, from: GlucoseUnit, to: GlucoseUnit): number {
  if (from === to) return value;
  return to === "mg/dL" ? value * mgDlPerMmolL : value / mgDlPerMmolL;
}
