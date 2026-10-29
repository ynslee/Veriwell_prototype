import { t } from "i18next";
import { formatNumber } from "../src/i18n/format";
import { useRef, useState } from "react";
import type { GestureResponderEvent, LayoutChangeEvent } from "react-native";
import { clockDialGeometry, formatClockInput, getClockDialValueAtPoint, getClockInputParts, shiftClockMinute } from "../utils/datePicker";
import { useTimePreferences } from "./useTimePreferences";

function formatDialNumber(value: number, minimumIntegerDigits = 1) {
  return formatNumber(value, { minimumIntegerDigits, maximumFractionDigits: 0, useGrouping: false });
}

export function useClockPicker(value: string) {
  const { timeFormat } = useTimePreferences();
  const is12Hour = timeFormat === "12h";
  const [initial] = useState(() => getClockInputParts(value));
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [mode, setMode] = useState<"hour" | "minute">("hour");
  const adjustSelected = (delta: number) => {
    const next = shiftClockMinute(hour, minute, delta * (mode === "hour" ? 60 : 1));
    setHour(next.hour);
    setMinute(next.minute);
  };
  return {
    is12Hour,
    period: hour >= 12 ? "PM" : "AM",
    setPeriod: (period: "AM" | "PM") => setHour(hour % 12 + (period === "PM" ? 12 : 0)),
    hourLabel: formatDialNumber(is12Hour ? hour % 12 || 12 : hour, 2),
    minuteLabel: formatDialNumber(minute, 2),
    mode,
    time: formatClockInput(hour, minute),
    dialValue: mode === "hour" ? hour % 12 : minute / 5,
    dialRadius: mode === "hour" && !is12Hour && (hour === 0 || hour > 12) ? clockDialGeometry.innerRadius : clockDialGeometry.outerRadius,
    dialOptions: Array.from({ length: mode === "hour" ? (is12Hour ? 12 : 24) : 60 }, (_, index) => {
      const value = mode === "hour" ? (index === 0 ? 12 : index === 12 ? 0 : index) : index;
      return {
        value,
        position: mode === "hour" ? index % 12 : index / 5,
        radius: mode === "hour" && index >= 12 ? clockDialGeometry.innerRadius : clockDialGeometry.outerRadius,
        label: formatDialNumber(value, mode === "hour" && value !== 0 ? 1 : 2),
        accessibilityLabel: mode === "hour" ? t("common:clock.hourValueLabel", { value: formatDialNumber(value) }) : t("common:clock.minuteValueLabel", { value: formatDialNumber(value) }),
        selected: mode === "hour" ? (is12Hour ? hour % 12 === value % 12 : hour === value) : minute === value
      };
    }),
    chooseHours: () => setMode("hour"),
    chooseMinutes: () => setMode("minute"),
    previewDial: (value: number) => {
      if (mode === "hour") setHour(is12Hour ? value % 12 + (hour >= 12 ? 12 : 0) : value);
      else setMinute(value);
    },
    selectDial: (value: number) => {
      if (mode === "hour") { setHour(is12Hour ? value % 12 + (hour >= 12 ? 12 : 0) : value); setMode("minute"); }
      else setMinute(value);
    },
    decrement: () => adjustSelected(-1),
    increment: () => adjustSelected(1)
  };
}

export function useClockGesture(clock: ReturnType<typeof useClockPicker>) {
  const [diameter, setDiameter] = useState<number>(clockDialGeometry.diameter);
  const gesture = useRef<{ mode: typeof clock.mode; diameter: number } | null>(null);
  const update = (event: GestureResponderEvent, commit: boolean) => {
    const active = gesture.current;
    if (!active || active.mode !== clock.mode || active.diameter !== diameter) return;
    const { locationX, locationY } = event.nativeEvent;
    // The face owns the hit target, so these coordinates never depend on a child,
    // a transform, Android's modal origin or an asynchronous window measurement.
    if (!Number.isFinite(locationX) || !Number.isFinite(locationY)) return;
    const value = getClockDialValueAtPoint(locationX, locationY,
      { left: 0, top: 0, width: diameter, height: diameter }, active.mode);
    if (value !== null) {
      if (commit) clock.selectDial(value);
      else clock.previewDial(value);
    }
  };
  return {
    diameter,
    scale: diameter / clockDialGeometry.diameter,
    onContainerLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      const next = Math.max(0, Math.min(layout.width, clockDialGeometry.diameter));
      if (next !== diameter) gesture.current = null;
      setDiameter(next);
    },
    // Keep a single, untransformed target for both direct taps and drags.
    onStartShouldSetResponder: () => true,
    onResponderGrant: (event: GestureResponderEvent) => { gesture.current = { mode: clock.mode, diameter }; update(event, false); },
    onResponderMove: (event: GestureResponderEvent) => update(event, false),
    onResponderRelease: (event: GestureResponderEvent) => { update(event, true); gesture.current = null; },
    onResponderTerminate: () => { gesture.current = null; },
    onResponderTerminationRequest: () => false
  };
}
