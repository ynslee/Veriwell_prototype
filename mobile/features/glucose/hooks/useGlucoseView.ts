import { useTimePreferences } from "../../../hooks/useTimePreferences";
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
import { buildMeasuredAt, formatDayLabel, getCurrentTimeInput, getMeasurementDateTimeInputs } from "../../../utils/date";

export function useGlucoseView() {
  const { formatTime, formatDateTime } = useTimePreferences();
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
    formatDateTime,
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
