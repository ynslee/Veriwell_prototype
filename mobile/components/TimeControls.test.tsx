import { useState } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text, TextInput } from "react-native";
import { TimePreferencesContext } from "../providers/TimePreferencesProvider";
import type { TimeFormat } from "../utils/time";
import { ClockPicker } from "./ClockPicker";
import { TimeInput } from "./TimeInput";
import { TimeFormatSetting } from "./TimeFormatSetting";

jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

let renderer: ReactTestRenderer;
afterEach(() => act(() => renderer?.unmount()));
const button = (label: string) => renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function");
function Preferences({ format, children }: { format: TimeFormat; children: React.ReactNode }) {
  return <TimePreferencesContext.Provider value={{ timeFormat: format, setTimeFormat: jest.fn(), error: null }}>{children}</TimePreferencesContext.Provider>;
}

it("renders an editable 12h draft but emits canonical times, including midnight/noon", () => {
  const change = jest.fn();
  function Field({ format }: { format: TimeFormat }) {
    const [value, setValue] = useState("00:05");
    return <Preferences format={format}><TimeInput accessibilityLabel="Time" value={value} onChangeText={(next) => { change(next); setValue(next); }} /></Preferences>;
  }
  act(() => { renderer = create(<Field format="12h" />); });
  const input = () => renderer.root.findByType(TextInput);
  expect(input().props.value).toBe("12:05");
  act(() => button("Time AM/PM").props.onPress());
  expect(change).toHaveBeenLastCalledWith("12:05");
  act(() => input().props.onChangeText("08:15"));
  expect(change).toHaveBeenLastCalledWith("20:15");
  act(() => renderer.update(<Field format="24h" />));
  expect(input().props.value).toBe("20:15");
  act(() => input().props.onChangeText("08:15 PM"));
  expect(input().props.value).toBe("20:15");
  expect(change).toHaveBeenCalledTimes(2);
  act(() => renderer.update(<Field format="12h" />));
  expect(input().props.value).toBe("08:15");
  act(() => input().props.onChangeText("13:00"));
  expect(change).toHaveBeenLastCalledWith("13:00 PM");
  expect(input().props.value).toBe("13:00");
  act(() => input().props.onChangeText("8:"));
  expect(input().props.value).toBe("8:");
  expect(change).toHaveBeenLastCalledWith("8: PM");
});

it("keeps a read-only time and its period disabled", () => {
  act(() => { renderer = create(<Preferences format="12h"><TimeInput accessibilityLabel="Scheduled" value="20:00" editable={false} /></Preferences>); });
  expect(renderer.root.findByType(TextInput).props.value).toBe("08:00");
  expect(button("Scheduled AM/PM").props.disabled).toBe(true);
});

it("uses a 12-hour dial with AM/PM and keeps its canonical value when formats change", () => {
  const select = jest.fn();
  const clock = (format: TimeFormat) => <Preferences format={format}><ClockPicker value="00:05" onSelect={select} onClose={jest.fn()} /></Preferences>;
  act(() => { renderer = create(clock("12h")); });
  expect(button("AM").props.accessibilityState.checked).toBe(true);
  expect(renderer.root.findAll((node) => /^Hour \d+$/.test(node.props.accessibilityLabel ?? "") && typeof node.props.onPress === "function")).toHaveLength(12);
  act(() => button("PM").props.onPress());
  act(() => button("Hour 8").props.onPress());
  act(() => button("Confirm time").props.onPress());
  expect(select).toHaveBeenLastCalledWith("20:05");
  act(() => renderer.update(clock("24h")));
  expect(button("Choose hours").findByType(Text).props.children).toBe("20");
  act(() => button("Choose hours").props.onPress());
  expect(button("Hour 20").props.accessibilityState.selected).toBe(true);
  act(() => renderer.update(clock("12h")));
  act(() => button("Hour 12").props.onPress());
  act(() => button("AM").props.onPress());
  act(() => button("Confirm time").props.onPress());
  expect(select).toHaveBeenLastCalledWith("00:05");
  for (let minute = 0; minute < 6; minute += 1) act(() => button("Subtract one minute").props.onPress());
  act(() => button("Confirm time").props.onPress());
  expect(select).toHaveBeenLastCalledWith("23:59");
  expect(button("PM").props.accessibilityState.checked).toBe(true);
});

it("changes the setting through accessible controls", () => {
  const setTimeFormat = jest.fn();
  act(() => { renderer = create(<TimePreferencesContext.Provider value={{ timeFormat: "24h", setTimeFormat, error: null }}><TimeFormatSetting /></TimePreferencesContext.Provider>); });
  expect(button("24-hour time").props.accessibilityState.checked).toBe(true);
  act(() => button("12-hour time").props.onPress());
  expect(setTimeFormat).toHaveBeenCalledWith("12h");
});

it.each<TimeFormat>(["12h", "24h"])("adjusts the selected clock part in %s mode, including midnight rollover", (format) => {
  const select = jest.fn();
  act(() => { renderer = create(<Preferences format={format}><ClockPicker value="23:59" onSelect={select} onClose={jest.fn()} /></Preferences>); });
  const press = (label: string) => act(() => button(label).props.onPress());
  const confirm = (time: string) => { press("Confirm time"); expect(select).toHaveBeenLastCalledWith(time); };

  press("Add one hour");
  confirm("00:59");
  expect(button("Choose hours").props.accessibilityState.selected).toBe(true);
  if (format === "12h") expect(button("AM").props.accessibilityState.checked).toBe(true);
  press("Subtract one hour");
  confirm("23:59");
  if (format === "12h") expect(button("PM").props.accessibilityState.checked).toBe(true);

  press("Choose minutes");
  press("Add one minute");
  confirm("00:00");
  expect(button("Choose minutes").props.accessibilityState.selected).toBe(true);
  press("Subtract one minute");
  confirm("23:59");
});
