import { useContext, useMemo } from "react";
import { TimePreferencesContext } from "../providers/TimePreferencesProvider";
import { formatClockTime, formatDateTime, formatTime } from "../utils/time";

export function useTimePreferences() {
  const preferences = useContext(TimePreferencesContext);
  const { timeFormat } = preferences;
  return useMemo(() => ({
    ...preferences,
    formatTime: (value: string | number | Date) => formatTime(value, timeFormat),
    formatDateTime: (value: string | number | Date) => formatDateTime(value, timeFormat),
    formatClockTime: (value: string) => formatClockTime(value, timeFormat)
  }), [preferences, timeFormat]);
}
