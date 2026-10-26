import { useState } from "react";
import { getMeasurementDateTimeInputs } from "../../../utils/date";
import { getCalendarMonth, getPickerDate } from "../../../utils/datePicker";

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
