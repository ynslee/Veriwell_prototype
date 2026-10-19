import { buildMeasuredAt, getMeasurementDateTimeInputs } from "./date";

export function getPickerDate(dateInput: string, timeInput = "12:00"): Date {
  const isoDate = buildMeasuredAt(dateInput, timeInput);
  return isoDate ? new Date(isoDate) : new Date();
}

export function getCalendarMonth(year: number, month: number, now = new Date()) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  return {
    label: first.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
    days: Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, index) => {
      const day = index - offset + 1;
      if (day < 1 || day > count) return null;
      const calendarDate = new Date(year, month, day, 12);
      const date = getMeasurementDateTimeInputs(calendarDate.toISOString()).date;
      return { day, date, future: calendarDate.getTime() > today.getTime() };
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

// Coordinates are relative to the center of the 248px clock face.
export function getClockDialValue(x: number, y: number, mode: "hour" | "minute"): number | null {
  const radius = Math.hypot(x, y);
  if (radius < 16) return null;
  const turn = (Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2);
  if (mode === "minute") return Math.round(turn * 60 / (Math.PI * 2)) % 60;
  const hour = Math.round(turn * 12 / (Math.PI * 2)) % 12;
  return radius < 78 ? (hour === 0 ? 0 : hour + 12) : (hour || 12);
}
