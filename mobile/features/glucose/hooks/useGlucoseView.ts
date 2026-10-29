import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { useRouter } from "expo-router";

import {
  convertGlucose,
  formatGlucose,
  formatGlucoseTarget,
  formatMeasurementValue,
  getGlucoseStatus,
  getGlucoseStatusLabel,
  getGlucoseTarget,
  getReadingsInRange,
  getGlucoseContextLabels,
  getEditingGlucoseContext,
  getGlucoseTrendLabels,
  glucoseTrendOptions,
  getGlucoseTagSuggestions,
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
    getGlucoseStatusLabel,
    getGlucoseTarget,
    getReadingsInRange,
    glucoseContextLabels: getGlucoseContextLabels(),
    getEditingGlucoseContext,
    glucoseTrendLabels: getGlucoseTrendLabels(),
    glucoseTrendOptions,
    glucoseTagSuggestions: getGlucoseTagSuggestions(),
    normalizeGlucoseTags,
    glucoseContextOptions,
    parseGlucoseTargetInput
  };
}

export function useGlucoseNavigation() {
  return useRouter();
}
