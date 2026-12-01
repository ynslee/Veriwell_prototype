import { buildMeasuredAt, getMeasurementDateTimeInputs } from "./date";
import { getFormattingLanguage } from "../src/i18n/format";

// The existing clock's logical drawing space. Rendering and hit-testing share
// these coordinates; they are geometry, not new theme sizing tokens.
export const clockDialGeometry = {
  diameter: 248, innerRadius: 60, outerRadius: 96,
  minuteTickRadius: 114, minuteLabelRadius: 88, deadZone: 16,
  handThickness: 2, pivotDiameter: 6
} as const;

export function getPickerDate(dateInput: string, timeInput = "12:00"): Date {
  const isoDate = buildMeasuredAt(dateInput, timeInput);
  return isoDate ? new Date(isoDate) : new Date();
}

export function getCalendarMonth(year: number, month: number, now = new Date(), minimumDate?: Date) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  return {
    label: first.toLocaleDateString(getFormattingLanguage(), { month: "long", year: "numeric" }),
    days: Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, index) => {
      const day = index - offset + 1;
      if (day < 1 || day > count) return null;
      const calendarDate = new Date(year, month, day, 12);
      const date = getMeasurementDateTimeInputs(calendarDate.toISOString()).date;
      const future = calendarDate.getTime() > today.getTime();
      const beforeMinimum = !!minimumDate && new Date(year, month, day + 1) <= minimumDate;
      return { day, date, future, disabled: future || beforeMinimum };
    })
  };
}

export function formatClockInput(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function shiftClockMinute(hour: number, minute: number, delta: number) {
  const total = ((hour * 60 + minute + delta) % 1440 + 1440) % 1440;
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

export function getClockInputParts(value: string, now = new Date()) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value)
    ? { hour: Number(value.slice(0, 2)), minute: Number(value.slice(3, 5)) }
    : { hour: now.getHours(), minute: now.getMinutes() };
}

// Coordinates are relative to the center of the logical clock drawing.
export function getClockDialValue(x: number, y: number, mode: "hour" | "minute"): number | null {
  const radius = Math.hypot(x, y);
  if (radius < clockDialGeometry.deadZone) return null;
  const turn = (Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2);
  if (mode === "minute") return Math.round(turn * 60 / (Math.PI * 2)) % 60;
  const hour = Math.round(turn * 12 / (Math.PI * 2)) % 12;
  return radius < (clockDialGeometry.innerRadius + clockDialGeometry.outerRadius) / 2 ? (hour === 0 ? 0 : hour + 12) : (hour || 12);
}

/** Normalize a page touch against the measured face, including ancestor scaling. */
export function getClockDialValueAtPoint(pageX: number, pageY: number,
  layout: { left: number; top: number; width: number; height: number }, mode: "hour" | "minute") {
  if (layout.width <= 0 || layout.height <= 0) return null;
  const center = clockDialGeometry.diameter / 2;
  return getClockDialValue(
    (pageX - layout.left) * clockDialGeometry.diameter / layout.width - center,
    (pageY - layout.top) * clockDialGeometry.diameter / layout.height - center,
    mode
  );
}
