import { getFormattingLanguage } from "../src/i18n/format";

export type TimeFormat = "12h" | "24h";
export const defaultTimeFormat: TimeFormat = "24h";

export function timeOptions(format: TimeFormat, timeZone?: string): Intl.DateTimeFormatOptions {
  return { hour: format === "24h" ? "2-digit" : "numeric", minute: "2-digit", hourCycle: format === "24h" ? "h23" : "h12", timeZone };
}

export function formatTime(value: string | number | Date, format: TimeFormat = defaultTimeFormat, timeZone?: string, language = getFormattingLanguage()) {
  return new Intl.DateTimeFormat(language, timeOptions(format, timeZone)).format(new Date(value));
}

export function formatDateTime(value: string | number | Date, format: TimeFormat = defaultTimeFormat, language = getFormattingLanguage()) {
  return new Intl.DateTimeFormat(language, { year: "numeric", month: "short", day: "numeric", ...timeOptions(format) }).format(new Date(value));
}

/** Clock values stay HH:mm internally, independently of their display format. */
export function parseClockTime(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):([0-5]\d)(?:\s*([AP]M))?$/i.exec(value.trim());
  if (!match) return null;
  let hour = Number(match[1]);
  if (match[3]) {
    if (hour < 1 || hour > 12) return null;
    hour = hour % 12 + (match[3].toUpperCase() === "PM" ? 12 : 0);
  } else if (hour > 23) return null;
  return { hour, minute: Number(match[2]) };
}

export function canonicalClockTime(hour: number, minute: number) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function formatClockTime(value: string, format: TimeFormat = defaultTimeFormat, language = getFormattingLanguage()) {
  const parts = parseClockTime(value);
  if (!parts) return value;
  // Scheduled wall-clock times have no date or timezone to convert.
  return formatTime(new Date(2000, 0, 1, parts.hour, parts.minute), format, undefined, language);
}

export function clockInputParts(value: string, format: TimeFormat) {
  const parts = parseClockTime(value);
  if (parts) return {
    text: canonicalClockTime(format === "12h" ? parts.hour % 12 || 12 : parts.hour, parts.minute),
    period: parts.hour >= 12 ? "PM" as const : "AM" as const
  };
  const period = /PM$/i.test(value) ? "PM" as const : "AM" as const;
  return { text: format === "12h" ? value.replace(/\s*[AP]M$/i, "") : value, period };
}
