import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { AppState, type AppStateStatus } from "react-native";

import { useTodayGreeting } from "./useTodayGreeting";

let mockProfile: { displayName: string } | null;
jest.mock("../../auth/hooks/AuthProvider", () => ({ useAuth: () => ({ profile: mockProfile }) }));

describe("useTodayGreeting", () => {
  let renderer: ReactTestRenderer;
  let greeting: string;
  let onAppStateChange: (state: AppStateStatus) => void;
  let removeSubscription: jest.Mock;

  function Probe() {
    greeting = useTodayGreeting();
    return null;
  }

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 9, 26, 11, 59, 30));
    mockProfile = { displayName: "Dorian" };
    removeSubscription = jest.fn();
    jest.spyOn(AppState, "addEventListener").mockImplementation((_event, listener) => {
      onAppStateChange = listener;
      return { remove: removeSubscription };
    });
    act(() => { renderer = create(<Probe />); });
  });

  afterEach(() => {
    act(() => renderer.unmount());
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it("updates at noon, evening and midnight without remounting", () => {
    expect(greeting).toBe("Good morning, Dorian");
    act(() => jest.advanceTimersByTime(30_000));
    expect(greeting).toBe("Good afternoon, Dorian");

    jest.setSystemTime(new Date(2026, 9, 26, 17, 59));
    act(() => jest.advanceTimersByTime(60_000));
    expect(greeting).toBe("Good evening, Dorian");

    jest.setSystemTime(new Date(2026, 9, 26, 23, 59));
    act(() => jest.advanceTimersByTime(60_000));
    expect(greeting).toBe("Good morning, Dorian");
  });

  it("refreshes immediately on returning to the foreground after time changes", () => {
    jest.setSystemTime(new Date(2026, 9, 26, 19, 25));
    act(() => onAppStateChange("active"));
    expect(greeting).toBe("Good evening, Dorian");
    expect(jest.getTimerCount()).toBe(1);
  });

  it("uses the current account profile and drops the name in demo mode", () => {
    mockProfile = { displayName: "Sam" };
    act(() => renderer.update(<Probe />));
    expect(greeting).toBe("Good morning, Sam");
    mockProfile = null;
    act(() => renderer.update(<Probe />));
    expect(greeting).toBe("Good morning");
  });

  it("removes the clock timer and app-state listener on unmount", () => {
    act(() => renderer.unmount());
    expect(jest.getTimerCount()).toBe(0);
    expect(removeSubscription).toHaveBeenCalledTimes(1);
  });
});
