import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Modal, ScrollView, StyleSheet, Text } from "react-native";
import type { GestureResponderEvent } from "react-native";
import { clockDialGeometry } from "../../../utils/datePicker";
import { CalendarPicker } from "../../../components/CalendarPicker";
import { ClockPicker } from "../../../components/ClockPicker";
import { TimePreferencesContext } from "../../../providers/TimePreferencesProvider";

jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

describe("responsive date/time pickers", () => {
  let renderer: ReactTestRenderer;
  let frame: { left: number; top: number; width: number; height: number };
  beforeEach(() => { frame = { left: 40, top: 60, width: 248, height: 248 }; });
  afterEach(() => act(() => renderer?.unmount()));
  const button = (label: string) => renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function");
  const dial = () => renderer.root.findByProps({ testID: "glucose-clock-dial" });
  const resized = (size: number) => act(() => {
    frame = { ...frame, width: size, height: size };
    renderer.root.findByProps({ testID: "clock-dial-container" }).props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: size, height: size } } });
  });
  const point = (position: number, radius: number): GestureResponderEvent => ({ nativeEvent: {
    locationX: (124 + Math.sin(position * Math.PI / 6) * radius) * frame.width / 248,
    locationY: (124 - Math.cos(position * Math.PI / 6) * radius) * frame.height / 248,
    // Modal/root coordinates deliberately disagree with the face-local coordinates.
    pageX: frame.left,
    pageY: frame.top
  } } as GestureResponderEvent);
  const mountClock = (onSelect = jest.fn(), onClose = jest.fn()) => act(() => {
    renderer = create(<ClockPicker value="12:30" onSelect={onSelect} onClose={onClose} />);
  });

  it("keeps drawing scale and physical touch selection aligned while resizing", () => {
    const select = jest.fn(); const close = jest.fn();
    mountClock(select, close);
    for (const size of [248, 186, 124, 248]) {
      act(() => button("Choose hours").props.onPress());
      resized(size);
      expect(StyleSheet.flatten(dial().props.style)).toMatchObject({ width: size, height: size });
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

  it("selects every hour directly on either ring without first dragging from the center", () => {
    const select = jest.fn();
    mountClock(select);
    for (const size of [248, 186, 124]) {
      resized(size);
      for (const radius of [clockDialGeometry.outerRadius, clockDialGeometry.innerRadius]) {
        for (let position = 0; position < 12; position += 1) {
          act(() => button("Choose hours").props.onPress());
          const event = point(position, radius);
          act(() => dial().props.onResponderGrant(event));
          act(() => dial().props.onResponderRelease(event));
          act(() => button("Confirm time").props.onPress());
          const hour = radius === clockDialGeometry.innerRadius ? (position ? position + 12 : 0) : position || 12;
          expect(select).toHaveBeenLastCalledWith(`${String(hour).padStart(2, "0")}:30`);
        }
      }
    }
  });

  it("cancels a gesture when the face resizes and accepts a fresh tap", () => {
    mountClock();
    act(() => dial().props.onResponderGrant(point(3, 60)));
    resized(124);
    act(() => dial().props.onResponderRelease(point(6, 96)));
    expect(button("Choose hours").props.accessibilityState.selected).toBe(true);
    act(() => dial().props.onResponderGrant(point(6, 96)));
    act(() => dial().props.onResponderRelease(point(6, 96)));
    expect(button("Choose minutes").props.accessibilityState.selected).toBe(true);
    act(() => button("Choose hours").props.onPress());
    expect(button("Hour 6").props.accessibilityState.selected).toBe(true);
  });

  it("keeps the native face square regardless of the container height and allows direct minute taps", () => {
    const select = jest.fn();
    mountClock(select);
    act(() => renderer.root.findByProps({ testID: "clock-dial-container" }).props.onLayout({ nativeEvent: { layout: { width: 186, height: 300 } } }));
    frame = { ...frame, width: 186, height: 186 };
    expect(StyleSheet.flatten(dial().props.style)).toMatchObject({ width: 186, height: 186 });
    expect(StyleSheet.flatten(dial().props.style).pointerEvents).toBe("box-only");
    expect(dial().findByProps({ testID: "clock-face-background" }).props.r).toBe(clockDialGeometry.diameter / 2);
    act(() => button("Choose minutes").props.onPress());
    for (let minute = 0; minute < 60; minute += 1) {
      act(() => dial().props.onResponderGrant(point(minute / 5, 96)));
      act(() => dial().props.onResponderRelease(point(minute / 5, 96)));
      act(() => button("Confirm time").props.onPress());
      expect(select).toHaveBeenLastCalledWith(`12:${String(minute).padStart(2, "0")}`);
    }
  });

  it("interprets a 12-hour dial drag in the selected AM/PM period", () => {
    const select = jest.fn();
    act(() => { renderer = create(<TimePreferencesContext.Provider value={{ timeFormat: "12h", setTimeFormat: jest.fn(), error: null }}>
      <ClockPicker value="12:30" onSelect={select} onClose={jest.fn()} />
    </TimePreferencesContext.Provider>); });
    resized(186);
    act(() => button("AM").props.onPress());
    act(() => dial().props.onResponderGrant(point(3, 60)));
    act(() => dial().props.onResponderRelease(point(3, 60)));
    act(() => button("Confirm time").props.onPress());
    expect(select).toHaveBeenLastCalledWith("03:30");
    act(() => button("PM").props.onPress());
    act(() => button("Confirm time").props.onPress());
    expect(select).toHaveBeenLastCalledWith("15:30");
  });

  it("provides scrollable content and dismisses without committing the draft", () => {
    const select = jest.fn(); const close = jest.fn();
    mountClock(select, close);
    expect(renderer.root.findByType(ScrollView).props.contentContainerClassName).toContain("grow");
    act(() => button("Hour 20").props.onPress());
    act(() => button("Dismiss picker").props.onPress());
    act(() => renderer.root.findByType(Modal).props.onRequestClose());
    expect(close).toHaveBeenCalledTimes(2);
    expect(select).not.toHaveBeenCalled();
  });

  it("preserves calendar navigation, column fractions, future-date disabling and selection", () => {
    const select = jest.fn(); const close = jest.fn();
    act(() => { renderer = create(<CalendarPicker value="12-06-2025" onSelect={select} onClose={close} />); });
    act(() => button("Previous month").props.onPress());
    const date = button("Choose date 14-05-2025");
    expect(StyleSheet.flatten(date.props.style).width).toBe(`${100 / 7}%`);
    act(() => date.props.onPress());
    expect(select).toHaveBeenCalledWith("14-05-2025");
    expect(close).toHaveBeenCalledTimes(1);
    act(() => renderer.update(<CalendarPicker key="future" value="12-06-2099" onSelect={select} onClose={close} />));
    expect(button("Choose date 14-06-2099").props.disabled).toBe(true);
  });

  it("opens at the first allowed month for an older date and disables days before the cutoff", () => {
    const select = jest.fn();
    act(() => {
      renderer = create(<CalendarPicker value="15-01-2020" minimumDate={new Date(2021, 9, 19)}
        onSelect={select} onClose={jest.fn()} />);
    });
    expect(button("Previous month").props.disabled).toBe(true);
    expect(button("Choose date 18-10-2021").props.disabled).toBe(true);
    expect(button("Choose date 19-10-2021").props.disabled).toBe(false);
    act(() => button("Choose date 19-10-2021").props.onPress());
    expect(select).toHaveBeenCalledWith("19-10-2021");
  });
});
