import { useRouter } from "expo-router";

import {
  convertGlucose,
  formatGlucose,
  formatGlucoseTarget,
  formatMeasurementValue,
  getGlucoseStatus,
  getGlucoseTarget,
  getReadingsInRange,
  glucoseContextLabels,
  glucoseContextOptions,
  parseGlucoseTargetInput
} from "../services/glucose";
import { buildMeasuredAt, formatDayLabel, formatTime, getCurrentTimeInput } from "../../../utils/date";

export function useGlucoseView() {
  return {
    buildMeasuredAt,
    convertGlucose,
    formatDayLabel,
    formatGlucose,
    formatGlucoseTarget,
    formatMeasurementValue,
    formatTime,
    getCurrentTimeInput,
    getGlucoseStatus,
    getGlucoseTarget,
    getReadingsInRange,
    glucoseContextLabels,
    glucoseContextOptions,
    parseGlucoseTargetInput
  };
}

export function useGlucoseNavigation() {
  return useRouter();
}
