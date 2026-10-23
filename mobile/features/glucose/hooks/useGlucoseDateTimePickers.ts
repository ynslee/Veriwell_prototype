import { useEffect, useRef, useState } from "react";

import type { GestureResponderEvent, LayoutChangeEvent, View } from "react-native";

import { getMeasurementDateTimeInputs } from "../../../utils/date";
import { clockDialGeometry, formatClockInput, getCalendarMonth, getClockDialValueAtPoint, getClockInputParts, getPickerDate, shiftClockMinute } from "../../../utils/datePicker";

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
    hourLabel: String(hour).padStart(2, "0"),
    minuteLabel: String(minute).padStart(2, "0"),
    mode,
    time: formatClockInput(hour, minute),
    dialValue: mode === "hour" ? hour % 12 : minute / 5,
    dialRadius: mode === "hour" && (hour === 0 || hour > 12) ? clockDialGeometry.innerRadius : clockDialGeometry.outerRadius,
    dialOptions: Array.from({ length: mode === "hour" ? 24 : 60 }, (_, index) => {
      const value = mode === "hour" ? (index === 0 ? 12 : index === 12 ? 0 : index) : index;
      return {
        value,
        position: mode === "hour" ? index % 12 : index / 5,
        radius: mode === "hour" && index >= 12 ? clockDialGeometry.innerRadius : clockDialGeometry.outerRadius,
        label: mode === "hour" && value !== 0 ? String(value) : String(value).padStart(2, "0"),
        accessibilityLabel: mode === "hour" ? `Hour ${value}` : `Minute ${value}`,
        selected: mode === "hour" ? hour === value : minute === value
      };
    }),
    chooseHours: () => setMode("hour"),
    chooseMinutes: () => setMode("minute"),
    previewDial: (value: number) => {
      if (mode === "hour") setHour(value);
      else setMinute(value);
    },
    selectDial: (value: number) => {
      if (mode === "hour") { setHour(value); setMode("minute"); }
      else setMinute(value);
    },
    subtractMinute: () => adjustMinute(-1),
    addMinute: () => adjustMinute(1)
  };
}

export function useGlucoseClockGesture(clock: ReturnType<typeof useGlucoseClockPicker>) {
  const dialRef = useRef<View>(null);
  const gesture = useRef(0);
  const [diameter, setDiameter] = useState<number>(clockDialGeometry.diameter);
  useEffect(() => () => { gesture.current += 1; }, []);
  const update = (event: GestureResponderEvent, commit: boolean) => {
    const { pageX, pageY } = event.nativeEvent;
    const currentGesture = gesture.current;
    dialRef.current?.measureInWindow((left, top, width, height) => {
      if (currentGesture !== gesture.current) return;
      const value = getClockDialValueAtPoint(pageX, pageY, { left, top, width, height }, clock.mode);
      if (value !== null) {
        if (commit) clock.selectDial(value);
        else clock.previewDial(value);
      }
    });
  };
  return {
    scale: diameter / clockDialGeometry.diameter,
    ref: dialRef,
    onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      // Invalidate measurements captured before a resize or a dialog reflow.
      gesture.current += 1;
      setDiameter(layout.width);
    },
    // Own the gesture from touch-down so number buttons do not interrupt a drag.
    onStartShouldSetResponderCapture: () => true,
    onResponderGrant: (event: GestureResponderEvent) => { gesture.current += 1; update(event, false); },
    onResponderMove: (event: GestureResponderEvent) => update(event, false),
    onResponderRelease: (event: GestureResponderEvent) => { gesture.current += 1; update(event, true); },
    onResponderTerminate: () => { gesture.current += 1; },
    onResponderTerminationRequest: () => false
  };
}
