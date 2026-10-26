import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useTimePreferences } from "../hooks/useTimePreferences";
import { TimePreferencesProvider, timePreferenceKey } from "./TimePreferencesProvider";

let state: ReturnType<typeof useTimePreferences>;
function Probe() {
  const preferences = useTimePreferences();
  useEffect(() => { state = preferences; }, [preferences]);
  return null;
}
let renderer: ReactTestRenderer;
const storage = jest.mocked(AsyncStorage);
beforeEach(async () => { await storage.clear(); storage.getItem.mockClear(); storage.setItem.mockClear(); });
afterEach(() => act(() => renderer?.unmount()));
const mount = async () => { await act(async () => { renderer = create(<TimePreferencesProvider><Probe /></TimePreferencesProvider>); }); };

it("defaults to 24h, saves changes and restores them after remounting", async () => {
  await mount();
  expect(state.timeFormat).toBe("24h");
  await act(async () => state.setTimeFormat("12h"));
  expect(state.timeFormat).toBe("12h");
  expect(storage.setItem).toHaveBeenCalledWith(timePreferenceKey, "12h");
  expect(state.formatClockTime("20:00")).toMatch(/8:00.*PM/);
  act(() => renderer.unmount());
  await mount();
  expect(state.timeFormat).toBe("12h");
});

it("does not overwrite a new choice with a delayed stored preference", async () => {
  let resolve!: (value: string) => void;
  storage.getItem.mockImplementationOnce(() => new Promise((complete) => { resolve = complete; }));
  await mount();
  await act(async () => { state.setTimeFormat("24h"); resolve("12h"); });
  expect(state.timeFormat).toBe("24h");
});

it("serializes writes and allows retrying a failed save", async () => {
  await mount();
  storage.setItem.mockRejectedValueOnce(new Error("Disk full"));
  await act(async () => state.setTimeFormat("12h"));
  expect(state.error).toContain("could not be saved");
  expect(state.timeFormat).toBe("12h");
  await act(async () => state.setTimeFormat("12h"));
  expect(state.error).toBeNull();
  await act(async () => { state.setTimeFormat("24h"); state.setTimeFormat("12h"); state.setTimeFormat("24h"); });
  expect(await storage.getItem(timePreferenceKey)).toBe("24h");
  expect(state.timeFormat).toBe("24h");
});

it("ignores invalid storage and reports load failures", async () => {
  storage.getItem.mockResolvedValueOnce("invalid");
  await mount();
  expect(state.timeFormat).toBe("24h");
  act(() => renderer.unmount());
  storage.getItem.mockRejectedValueOnce(new Error("Storage unavailable"));
  await mount();
  expect(state.error).toContain("Could not load");
});
