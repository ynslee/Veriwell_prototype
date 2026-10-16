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
  getEditingGlucoseContext,
  glucoseTrendLabels,
  glucoseTrendOptions,
  glucoseTagSuggestions,
  normalizeGlucoseTags,
  glucoseContextOptions,
  parseGlucoseValue,
  parseGlucoseTargetInput
} from "../services/glucose";
import { buildMeasuredAt, formatDayLabel, formatTime, getCurrentTimeInput, getMeasurementDateTimeInputs } from "../../../utils/date";

export function useGlucoseView() {
  return {
    buildMeasuredAt,
    getMeasurementDateTimeInputs,
    parseGlucoseValue,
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
    getEditingGlucoseContext,
    glucoseTrendLabels,
    glucoseTrendOptions,
    glucoseTagSuggestions,
    normalizeGlucoseTags,
    glucoseContextOptions,
    parseGlucoseTargetInput
  };
}

export function useGlucoseNavigation() {
  return useRouter();
}
