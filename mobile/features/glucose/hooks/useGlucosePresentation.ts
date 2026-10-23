import type { GlucoseUnit } from "../types";
import { getGlucoseHistoryRecords, glucoseUnits } from "../services/glucose";
import { useGlucose } from "./GlucoseProvider";

export function useGlucoseUnits(): GlucoseUnit[] {
  return glucoseUnits;
}

export function useGlucoseHistoryRecords() {
  const { measurements } = useGlucose();
  return getGlucoseHistoryRecords(measurements);
}
