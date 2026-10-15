import type { GlucoseMeasurement, GlucoseUnit } from "../types";
import { formatTime } from "../../../utils/date";
import { formatMeasurementValue, glucoseContextLabels, glucoseUnits } from "../services/glucose";
import { useGlucose } from "./GlucoseProvider";

export function useGlucoseCardData(measurement: GlucoseMeasurement) {
  const { preferredUnit } = useGlucose();

  return {
    contextLabel: glucoseContextLabels[measurement.context],
    displayValue: formatMeasurementValue(measurement, preferredUnit),
    preferredUnit,
    timeLabel: formatTime(measurement.measuredAt)
  };
}

export function useGlucoseUnits(): GlucoseUnit[] {
  return glucoseUnits;
}
