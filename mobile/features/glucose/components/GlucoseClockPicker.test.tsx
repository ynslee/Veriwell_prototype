import { act, create, type ReactTestRenderer } from "react-test-renderer";
import type { GestureResponderEvent, View } from "react-native";

import { useGlucoseClockGesture, useGlucoseClockPicker } from "../hooks/useGlucoseDateTimePickers";

it("previews dragged hours, switches on release, and retains a dragged minute", () => {
  let clock!: ReturnType<typeof useGlucoseClockPicker>;
  let gesture!: ReturnType<typeof useGlucoseClockGesture>;
  let renderer!: ReactTestRenderer;
  function Probe() {
    clock = useGlucoseClockPicker("09:30");
    gesture = useGlucoseClockGesture(clock);
    return null;
  }
  act(() => { renderer = create(<Probe />); });
  gesture.ref.current = { measureInWindow: (callback: (x: number, y: number) => void) => callback(20, 40) } as View;
  const touch = (x: number, y: number) => ({ nativeEvent: { pageX: 20 + 124 + x, pageY: 40 + 124 + y } }) as GestureResponderEvent;
  act(() => gesture.onResponderGrant(touch(0, -96)));
  act(() => gesture.onResponderMove(touch(60, 0)));
  expect(clock.hourLabel).toBe("15");
  expect(clock.mode).toBe("hour");
  act(() => gesture.onResponderRelease(touch(60, 0)));
  expect(clock.mode).toBe("minute");
  const angle = 37 * Math.PI / 30;
  const minuteTouch = touch(Math.sin(angle) * 96, -Math.cos(angle) * 96);
  act(() => gesture.onResponderGrant(touch(96, 0)));
  act(() => gesture.onResponderMove(minuteTouch));
  expect(clock.minuteLabel).toBe("37");
  act(() => gesture.onResponderRelease(minuteTouch));
  expect(clock.time).toBe("15:37");
  act(() => renderer.unmount());
});
