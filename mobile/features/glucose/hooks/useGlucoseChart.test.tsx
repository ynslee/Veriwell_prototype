import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { AppState } from "react-native";
import { useGlucoseChart } from "./useGlucoseChart";
import type { GlucoseMeasurement } from "../types";

const now = Date.parse("2026-10-26T12:00:00Z");
const mockLoadMoreHistory = jest.fn<Promise<void>, []>();
let mockHistory = { hasMoreHistory: true, historyLoadingMore: false, historyFetching: false, historyError: null as string | null };
jest.mock("./GlucoseProvider", () => ({ useGlucose: () => ({ ...mockHistory, loadMoreHistory: mockLoadMoreHistory }) }));
const reading = (id: number, age: number): GlucoseMeasurement => ({
  id: String(id), value: 120, unit: "mg/dL", measuredAt: new Date(now - age).toISOString(),
  createdAt: "2026-10-26T12:00:00Z", updatedAt: "2026-10-26T12:00:00Z", context: "fasting", source: "manual"
});
let state: ReturnType<typeof useGlucoseChart>;
function Probe({ measurements }: { measurements: GlucoseMeasurement[] }) {
  const chart = useGlucoseChart(measurements);
  useEffect(() => { state = chart; }, [chart]);
  return null;
}
let renderer: ReactTestRenderer;
beforeEach(() => {
  jest.useFakeTimers().setSystemTime(now);
  mockLoadMoreHistory.mockReset().mockResolvedValue(undefined);
  mockHistory = { hasMoreHistory: true, historyLoadingMore: false, historyFetching: false, historyError: null };
});
afterEach(() => { act(() => renderer?.unmount()); jest.useRealTimers(); jest.restoreAllMocks(); });

it("loads beyond the first page until the entire 8-hour window is covered", () => {
  const first = Array.from({ length: 50 }, (_, i) => reading(i, i * 60_000));
  act(() => { renderer = create(<Probe measurements={first} />); });
  expect(mockLoadMoreHistory).toHaveBeenCalledTimes(1);
  const second = [...first, ...Array.from({ length: 50 }, (_, i) => reading(50 + i, (i + 50) * 60_000))];
  act(() => renderer.update(<Probe measurements={second} />));
  expect(mockLoadMoreHistory).toHaveBeenCalledTimes(2);
  act(() => renderer.update(<Probe measurements={[...second, reading(100, 13 * 60 * 60_000)]} />));
  expect(mockLoadMoreHistory).toHaveBeenCalledTimes(2);
  expect(state.measurements).toHaveLength(100);
});

it("does not loop on unchanged pages, concurrent fetches or history errors", () => {
  const measurements = [reading(0, 1000)];
  mockHistory.historyFetching = true;
  act(() => { renderer = create(<Probe measurements={measurements} />); });
  expect(mockLoadMoreHistory).not.toHaveBeenCalled();
  mockHistory.historyFetching = false;
  act(() => renderer.update(<Probe measurements={[...measurements]} />));
  expect(mockLoadMoreHistory).toHaveBeenCalledTimes(1);
  act(() => renderer.update(<Probe measurements={[...measurements]} />));
  expect(mockLoadMoreHistory).toHaveBeenCalledTimes(1);
  mockHistory.historyError = "Offline";
  act(() => renderer.update(<Probe measurements={[...measurements, reading(1, 2000)]} />));
  expect(mockLoadMoreHistory).toHaveBeenCalledTimes(1);
});

it("expires points without user input, moves the window and catches up on foregrounding", () => {
  mockHistory.hasMoreHistory = false;
  const appState = jest.spyOn(AppState, "addEventListener");
  const measurements = [reading(0, 8 * 60 * 60_000 - 1000), reading(1, 60_000)];
  act(() => { renderer = create(<Probe measurements={measurements} />); });
  expect(state.measurements).toHaveLength(2);
  act(() => jest.advanceTimersByTime(1000));
  expect(state.measurements.map((item) => item.id)).toEqual(["1"]);
  expect(state.now).toBe(now + 1000);
  act(() => { jest.setSystemTime(now + 13 * 60 * 60_000); appState.mock.calls.at(-1)![1]("active"); });
  expect(state.measurements).toEqual([]);
});
