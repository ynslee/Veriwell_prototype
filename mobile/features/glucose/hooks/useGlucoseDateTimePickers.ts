import { useState } from "react";

import { getMeasurementDateTimeInputs } from "../../../utils/date";
import { formatClockInput, getCalendarMonth, getClockInputParts, getPickerDate, shiftClockMinute } from "../../../utils/datePicker";

export function useGlucoseCalendarPicker(value: string) {
  const initial = getPickerDate(value);
  const [month, setMonth] = useState(() => new Date(initial.getFullYear(), initial.getMonth(), 1));
  const changeMonth = (delta: number) => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  return {
    calendar: getCalendarMonth(month.getFullYear(), month.getMonth()),
    selected: getMeasurementDateTimeInputs(initial.toISOString()).date,
    previousMonth: () => changeMonth(-1),
    nextMonth: () => changeMonth(1)
  };
}

export function useGlucoseClockPicker(value: string) {
  const [initial] = useState(() => getClockInputParts(value));
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [mode, setMode] = useState<"hour" | "minute">("hour");
  const adjustMinute = (delta: number) => {
    const next = shiftClockMinute(hour, minute, delta);
    setHour(next.hour);
    setMinute(next.minute);
  };
  return {
    hourLabel: String(hour % 12 || 12).padStart(2, "0"),
    minuteLabel: String(minute).padStart(2, "0"),
    mode,
    time: formatClockInput(hour, minute),
    dialValue: mode === "hour" ? hour % 12 : minute / 5,
    periodOptions: (["AM", "PM"] as const).map((label) => ({ label, selected: (hour < 12) === (label === "AM") })),
    dialOptions: Array.from({ length: 12 }, (_, index) => {
      const value = mode === "hour" ? index || 12 : index * 5;
      return {
        index,
        label: mode === "hour" ? String(value) : String(value).padStart(2, "0"),
        accessibilityLabel: mode === "hour" ? `Hour ${value}` : `Minute ${value}`,
        selected: mode === "hour" ? hour % 12 === index : minute === value
      };
    }),
    chooseHours: () => setMode("hour"),
    chooseMinutes: () => setMode("minute"),
    selectPeriod: (period: "AM" | "PM") => setHour(hour % 12 + (period === "PM" ? 12 : 0)),
    selectDial: (index: number) => {
      if (mode === "hour") { setHour(index + (hour >= 12 ? 12 : 0)); setMode("minute"); }
      else setMinute(index * 5);
    },
    subtractMinute: () => adjustMinute(-1),
    addMinute: () => adjustMinute(1)
  };
}
