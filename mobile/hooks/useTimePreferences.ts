import { useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { TimePreferencesContext } from "../providers/TimePreferencesProvider";
import { formatClockTime, formatDateTime, formatTime } from "../utils/time";

export function useTimePreferences() {
  const preferences = useContext(TimePreferencesContext);
  const { i18n } = useTranslation();
  const language = i18n.language;
  const { timeFormat } = preferences;
  return useMemo(() => ({
    ...preferences,
    language,
    formatTime: (value: string | number | Date) => formatTime(value, timeFormat, undefined, language),
    formatDateTime: (value: string | number | Date) => formatDateTime(value, timeFormat, language),
    formatClockTime: (value: string) => formatClockTime(value, timeFormat, language)
  }), [preferences, timeFormat, language]);
}
