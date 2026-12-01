import { t } from "i18next";
import { getFormattingLanguage } from "../src/i18n/format";

export { formatTime } from "./time";

/** Earliest accepted log day, based on the same UTC calendar used by the API. */
export function earliestLogDate(now = new Date()): Date {
  const year = now.getUTCFullYear() - 5;
  const month = now.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(now.getUTCDate(), lastDay)));
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function isToday(isoDate: string): boolean {
  return startOfDay(new Date(isoDate)).getTime() === startOfDay(new Date()).getTime();
}

export function formatDayLabel(isoDate: string): string {
  const date = startOfDay(new Date(isoDate));
  const today = startOfDay(new Date());
  const yesterday = startOfDay(new Date());
  yesterday.setDate(today.getDate() - 1);

  if (date.getTime() === today.getTime()) {
    return t("common:dates.todayLabel");
  }

  if (date.getTime() === yesterday.getTime()) {
    return t("common:dates.yesterdayLabel");
  }

  return new Intl.DateTimeFormat(getFormattingLanguage(), { month: "short", day: "numeric" }).format(date);
}

export function getCurrentTimeInput(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
}

export function buildMeasuredAt(dateInput: string, timeInput: string): string | null {
  const cleanDate = dateInput.trim();
  const cleanTime = timeInput.trim();
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(cleanTime);

  if (!timeMatch) {
    return null;
  }

  let date = new Date();

  if (cleanDate.toLowerCase() !== "today") {
    const dateMatch = /^(\d{2})-(\d{2})-(\d{4})$/.exec(cleanDate);

    if (!dateMatch) {
      return null;
    }

    const year = Number(dateMatch[3]);
    const monthIndex = Number(dateMatch[2]) - 1;
    const day = Number(dateMatch[1]);
    date = new Date(year, monthIndex, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== monthIndex ||
      date.getDate() !== day
    ) {
      return null;
    }
  }

  date.setHours(Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);

  // Reject local times skipped by daylight-saving transitions.
  if (date.getHours() !== Number(timeMatch[1]) || date.getMinutes() !== Number(timeMatch[2])) return null;
  return date.toISOString();
}

/** Date/time inputs use the local timezone; storage uses UTC ISO timestamps. */
export function getMeasurementDateTimeInputs(isoDate: string) {
  const date = new Date(isoDate);
  const pad = (value: number) => String(value).padStart(2, "0");
  return {
    date: `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`
  };
}
