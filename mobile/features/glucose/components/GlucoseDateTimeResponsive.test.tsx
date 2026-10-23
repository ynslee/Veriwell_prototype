import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Modal, ScrollView, StyleSheet, Text } from "react-native";
import type { GestureResponderEvent } from "react-native";
import { clockDialGeometry } from "../../../utils/datePicker";
import { GlucoseCalendarPicker, GlucoseClockPicker } from "./GlucoseDateTimePickers";

jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

describe("responsive date/time pickers", () => {
  let renderer: ReactTestRenderer;
  let frame: { left: number; top: number; width: number; height: number };
  let pending: (() => void)[];
  let delay: boolean;
  beforeEach(() => { frame = { left: 40, top: 60, width: 248, height: 248 }; pending = []; delay = false; });
  afterEach(() => act(() => renderer?.unmount()));
  const button = (label: string) => renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function");
  const dial = () => renderer.root.findByProps({ testID: "glucose-clock-dial" });
  const resized = (size: number) => act(() => {
    frame = { ...frame, width: size, height: size };
    dial().props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: size, height: size } } });
  });
  const point = (position: number, radius: number): GestureResponderEvent => ({ nativeEvent: {
    pageX: frame.left + (124 + Math.sin(position * Math.PI / 6) * radius) * frame.width / 248,
    pageY: frame.top + (124 - Math.cos(position * Math.PI / 6) * radius) * frame.height / 248
  } } as GestureResponderEvent);
  const mountClock = (onSelect = jest.fn(), onClose = jest.fn()) => act(() => {
    renderer = create(<GlucoseClockPicker value="12:30" onSelect={onSelect} onClose={onClose} />);
  });
  const configureMeasurement = () => {
    const native = dial().findAll((node) => typeof node.instance?.measureInWindow === "function")[0];
    native.instance.measureInWindow.mockImplementation((callback: (left: number, top: number, width: number, height: number) => void) => {
      const current = { ...frame };
      const complete = () => callback(current.left, current.top, current.width, current.height);
      if (delay) pending.push(complete); else complete();
    });
  };

  it("keeps drawing scale and physical touch selection aligned while resizing", () => {
    const select = jest.fn(); const close = jest.fn();
    mountClock(select, close);
    configureMeasurement();
    for (const size of [248, 186, 124, 248]) {
      act(() => button("Choose hours").props.onPress());
      resized(size);
      expect(dial().findAll((node) => StyleSheet.flatten(node.props.style)?.transformOrigin === "top left")
        .some((node) => StyleSheet.flatten(node.props.style).transform[0].scale === size / clockDialGeometry.diameter)).toBe(true);
      act(() => dial().props.onResponderGrant(point(3, 60)));
      expect(button("Hour 15").props.accessibilityState.selected).toBe(true);
      act(() => dial().props.onResponderRelease(point(3, 60)));
      expect(button("Choose minutes").props.accessibilityState.selected).toBe(true);
      act(() => dial().props.onResponderGrant(point(7, 96)));
      act(() => dial().props.onResponderRelease(point(7, 96)));
      expect(button("Choose minutes").findByType(Text).props.children).toBe("35");
    }
    act(() => button("Confirm time").props.onPress());
    expect(select).toHaveBeenCalledWith("15:35");
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("ignores delayed gesture measurements captured before a layout change", () => {
    mountClock();
    configureMeasurement();
    delay = true;
    act(() => dial().props.onResponderGrant(point(3, 60)));
    expect(pending).toHaveLength(1);
    resized(124);
    act(() => pending.shift()!());
    expect(button("Hour 12").props.accessibilityState.selected).toBe(true);
    expect(button("Hour 15").props.accessibilityState.selected).toBe(false);
    delay = false;
    act(() => dial().props.onResponderRelease(point(3, 60)));
    expect(button("Choose minutes").props.accessibilityState.selected).toBe(true);
  });

  it("provides scrollable content and dismisses without committing the draft", () => {
    const select = jest.fn(); const close = jest.fn();
    mountClock(select, close);
    configureMeasurement();
    expect(renderer.root.findByType(ScrollView).props.contentContainerClassName).toContain("grow");
    act(() => button("Hour 20").props.onPress());
    act(() => button("Dismiss picker").props.onPress());
    act(() => renderer.root.findByType(Modal).props.onRequestClose());
    expect(close).toHaveBeenCalledTimes(2);
    expect(select).not.toHaveBeenCalled();
  });

  it("preserves calendar navigation, column fractions, future-date disabling and selection", () => {
    const select = jest.fn(); const close = jest.fn();
    act(() => { renderer = create(<GlucoseCalendarPicker value="12-06-2025" onSelect={select} onClose={close} />); });
    act(() => button("Previous month").props.onPress());
    const date = button("Choose date 14-05-2025");
    expect(StyleSheet.flatten(date.props.style).width).toBe(`${100 / 7}%`);
    act(() => date.props.onPress());
    expect(select).toHaveBeenCalledWith("14-05-2025");
    expect(close).toHaveBeenCalledTimes(1);
    act(() => renderer.update(<GlucoseCalendarPicker key="future" value="12-06-2099" onSelect={select} onClose={close} />));
    expect(button("Choose date 14-06-2099").props.disabled).toBe(true);
  });
});
