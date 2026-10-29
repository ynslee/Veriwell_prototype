import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Dimensions, ScrollView, StyleSheet, Text as NativeText } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { colors } from "../../../constants/tokens";
import type { GlucoseMeasurement, GlucoseTarget, GlucoseUnit } from "../types";
import { GlucoseSummaryCard } from "./GlucoseSummaryCard";
import { GlucoseTrendChart } from "./GlucoseTrendChart";
import { TimePreferencesContext } from "../../../providers/TimePreferencesProvider";

const mockPush = jest.fn();
let mockIsMedicalDevice = false;
jest.mock("../../../constants/appConfig", () => ({
  appConfig: { get isMedicalDevice() { return mockIsMedicalDevice; } }
}));
let mockUnit: GlucoseUnit = "mg/dL";
const mockTarget: GlucoseTarget = { low: 70, high: 180, unit: "mg/dL" };
jest.mock("../hooks/GlucoseProvider", () => ({ useGlucose: () => ({ preferredUnit: mockUnit, target: mockTarget }) }));
jest.mock("../hooks/useGlucoseView", () => ({
  useGlucoseNavigation: () => ({ push: mockPush }),
  useGlucoseView: () => ({
    convertGlucose: (value: number, from: string, to: string) => from === to ? value : to === "mg/dL" ? value * 18 : value / 18,
    formatGlucose: (value: number, unit: string) => unit === "mg/dL" ? String(Math.round(value)) : value.toFixed(1),
    formatGlucoseTarget: () => "70–180 mg/dL",
    formatTime: (value: string) => value.slice(11, 16),
    formatMeasurementValue: (measurement: GlucoseMeasurement) => String(measurement.value),
    getGlucoseTarget: (unit: string, target: GlucoseTarget) => unit === "mg/dL" ? target : { low: target.low / 18, high: target.high / 18 },
    getGlucoseStatusLabel: (status: string | null) => status,
    getGlucoseStatus: (measurement: GlucoseMeasurement) => measurement.value >= 70 && measurement.value <= 180 ? "In range" : "High"
  })
}));
function measurement(id: string, value: number, hour: string): GlucoseMeasurement {
  const date = `2026-10-01T${hour}:00:00.000Z`;
  return { id, value, measuredAt: date, unit: "mg/dL", context: "fasting", source: "manual", createdAt: date, updatedAt: date };
}
const readings = [measurement("latest", 120, "12"), measurement("high", 220, "10"), measurement("old", 90, "09")];

describe("glucose summary and rolling chart", () => {
  let renderer: ReactTestRenderer;
  let window: ReturnType<typeof Dimensions.get>;
  beforeEach(() => { jest.useFakeTimers().setSystemTime(new Date("2026-10-01T12:00:00Z")); mockIsMedicalDevice = false; mockUnit = "mg/dL"; mockPush.mockClear(); window = Dimensions.get("window"); });
  afterEach(() => { act(() => { renderer?.unmount(); Dimensions.set({ window }); }); jest.useRealTimers(); });
  const texts = () => renderer.root.findAllByType(NativeText);
  const measureParent = (width = 320) => act(() => renderer.root.findByProps({ testID: "glucose-trend-viewport" }).props.onLayout({ nativeEvent: { layout: { width } } }));

  it.each([false, true])("gates measurement colours when isMedicalDevice is %s", (isMedicalDevice) => {
    mockIsMedicalDevice = isMedicalDevice;
    const measurements = [...readings, measurement("low", 60, "11")];
    act(() => { renderer = create(<GlucoseTrendChart measurements={measurements} />); });
    measureParent();
    const expectedColors = isMedicalDevice
      ? [colors.accent, colors.danger, colors.danger, colors.accent]
      : measurements.map(() => colors.textMuted);
    expect(renderer.root.findAllByType(Circle).map((dot) => dot.props.fill)).toEqual(expectedColors);
    const labels = texts().filter((node) => node.props.testID?.startsWith("glucose-chart-value-"));
    expect(labels.map((node) => StyleSheet.flatten(node.props.style).color)).toEqual(expectedColors);
    const leaders = renderer.root.findAllByType(Line).filter((line) => line.props.opacity === 0.5 && line.props.stroke !== colors.border);
    expect(leaders.map((line) => line.props.stroke)).toEqual(expectedColors);
    // Input is newest-first; each chronological segment follows its right-hand reading.
    expect(renderer.root.findAllByType(Path).map((segment) => segment.props.stroke)).toEqual(expectedColors.slice(1));
    const boundaries = renderer.root.findAllByType(Line).filter((line) => line.props.strokeDasharray);
    expect(boundaries.map((line) => line.props.stroke)).toEqual(Array(2).fill(isMedicalDevice ? colors.accent : colors.textMuted));
    const rangeFill = renderer.root.findAllByType(Rect);
    expect(rangeFill).toHaveLength(isMedicalDevice ? 1 : 0);
    if (isMedicalDevice) {
      expect(rangeFill[0].props.fill).toBe(colors.accent);
      expect(rangeFill[0].props.fillOpacity).toBeGreaterThan(0);
      expect(rangeFill[0].props.fillOpacity).toBeLessThan(1);
    }
    const point = renderer.root.findByProps({ testID: "glucose-chart-point-low" });
    act(() => point.props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/glucose/[id]", params: { id: "low" } });
  });

  it("plots all recent points against the complete 8-hour UTC axis and labels every point", () => {
    const measurements = [...readings, measurement("expired", 110, "08"), ...Array.from({ length: 7 }, (_, index) => measurement(`extra-${index}`, 100 + index, String(index + 1).padStart(2, "0")))];
    measurements[3] = { ...measurements[3], measuredAt: "2026-09-30T12:00:00Z" };
    act(() => { renderer = create(<GlucoseTrendChart measurements={measurements} />); });
    measureParent();
    const circles = renderer.root.findAllByType(Circle);
    expect(circles).toHaveLength(6);
    const valueLabels = texts().filter((node) => node.props.testID?.startsWith("glucose-chart-value-"));
    const timeLabels = texts().filter((node) => node.props.testID?.startsWith("glucose-chart-tick-"));
    expect(valueLabels).toHaveLength(6);
    expect(timeLabels.length).toBeGreaterThanOrEqual(4);
    expect(timeLabels.length).toBeLessThanOrEqual(5);
    for (const label of timeLabels) {
      expect(label.props.children).toMatch(/^\d{2}:00$/);
      expect(Number(label.props.children.slice(0, 2)) % 2).toBe(0);
    }
    expect(valueLabels.map((node) => node.props.children)).toEqual(expect.arrayContaining(["90", "220", "120"]));
    expect(circles.every((circle) => circle.props.fill === colors.textMuted)).toBe(true);
    const plotWidth = renderer.root.findByType(Svg).props.width as number;
    // The axis runs from 04:00 to noon; 05:00 is one hour into the window.
    expect(circles[0].props.cx).toBeCloseTo(12 + (plotWidth - 24) / 8);
    expect(circles.at(-1)?.props.cx).toBeCloseTo(plotWidth - 12);
    expect(renderer.root.findAllByType(Path)).toHaveLength(circles.length - 1);
    expect(renderer.root.findAllByType(Line).filter((node) => node.props.strokeDasharray)).toHaveLength(2);
    for (const circle of circles) {
      expect(circle.props.cx).toBeGreaterThanOrEqual(circle.props.r + circle.props.strokeWidth / 2);
      expect(circle.props.cx).toBeLessThanOrEqual(plotWidth - circle.props.r - circle.props.strokeWidth / 2);
      expect(Number.isFinite(circle.props.cy)).toBe(true);
    }
  });

  it("fits labels to measured native text, grows for large fonts and shrinks again on resize", () => {
    act(() => { renderer = create(<GlucoseTrendChart measurements={readings} />); });
    measureParent();
    const measure = (width: number, height: number) => act(() => {
      texts().filter((node) => node.props.testID?.startsWith("glucose-chart-measure-"))
        .forEach((node) => node.props.onLayout({ nativeEvent: { layout: { width, height } } }));
    });
    measure(47.5, 16.5);
    for (const width of [320, 360, 412, 600, 840, 1024, 320]) {
      act(() => renderer.root.findByProps({ testID: "glucose-trend-viewport" }).props.onLayout({ nativeEvent: { layout: { width } } }));
      const plotWidth = renderer.root.findByType(Svg).props.width as number;
      const labels = texts().filter((node) => /glucose-chart-(value|tick)-/.test(node.props.testID ?? ""));
      for (const label of labels) {
        const style = StyleSheet.flatten(label.props.style);
        expect(style.left).toBeGreaterThanOrEqual(0);
        expect(style.left + style.width).toBeLessThanOrEqual(plotWidth);
        // Include breathing room beyond the rounded native text measurement.
        expect(style.width).toBeGreaterThan(48);
        expect(style.top).toBeGreaterThanOrEqual(0);
        expect(label.props.allowFontScaling).toBe(true);
        expect(label.props.maxFontSizeMultiplier).toBe(2);
        expect(label.props.numberOfLines).toBe(1);
      }
    }
    const height = () => StyleSheet.flatten(renderer.root.findByProps({ testID: "glucose-trend-plot" }).props.style).height as number;
    act(() => Dimensions.set({ window: { ...window, fontScale: 2 } }));
    measure(96, 34);
    const enlarged = height();
    act(() => Dimensions.set({ window: { ...window, fontScale: 1 } }));
    measure(48, 17);
    expect(height()).toBeLessThan(enlarged);
  });

  it("shows no stale/future points and keeps single or coincident timestamps finite", () => {
    act(() => { renderer = create(<GlucoseTrendChart measurements={[{ ...readings[0], measuredAt: "2026-09-30T12:00:00Z" }, { ...readings[1], measuredAt: "2026-10-01T12:01:00Z" }]} />); });
    measureParent();
    expect(renderer.root.findAllByType(Circle)).toHaveLength(0);
    expect(texts().filter((node) => node.props.testID?.startsWith("glucose-chart-tick-")).length).toBeGreaterThanOrEqual(4);
    expect(texts().some((node) => node.props.children === "No measurements in the last 8 hours.")).toBe(true);
    for (const measurements of [[readings[0]], [readings[0], { ...readings[1], measuredAt: readings[0].measuredAt }]]) {
      act(() => renderer.update(<GlucoseTrendChart measurements={measurements} />));
      const points = renderer.root.findAllByType(Circle);
      expect(points).toHaveLength(measurements.length);
      expect(renderer.root.findAllByType(Path)).toHaveLength(measurements.length - 1);
      expect(new Set(points.map((point) => point.props.cx)).size).toBe(1);
      points.forEach((point) => expect(Number.isFinite(point.props.cy)).toBe(true));
    }
    mockUnit = "mmol/L";
    act(() => renderer.update(<GlucoseTrendChart measurements={readings} />));
    expect(texts().find((node) => node.props.testID === "glucose-chart-value-latest")?.props.children).toBe("6.7");
    expect(texts().filter((node) => node.props.testID?.startsWith("glucose-chart-target-")).map((node) => node.props.children)).toEqual(["10.0", "3.9"]);
  });

  it("fits dense data to the parent's width without a scroll container or omitted labels", () => {
    const measurements = Array.from({ length: 30 }, (_, i) => ({
      ...readings[0], id: `dense-${i}`, measuredAt: new Date(Date.parse(readings[0].measuredAt) - i * 60_000).toISOString()
    }));
    act(() => { renderer = create(<GlucoseTrendChart measurements={measurements} />); });
    for (const width of [240, 320, 600, 1024, 240]) {
      measureParent(width);
      expect(renderer.root.findAllByType(ScrollView)).toHaveLength(0);
      expect(StyleSheet.flatten(renderer.root.findByProps({ testID: "glucose-trend-plot" }).props.style).width).toBe(width);
      expect(renderer.root.findAllByType(Circle)).toHaveLength(30);
      const plotWidth = renderer.root.findByType(Svg).props.width as number;
      const labels = texts().filter((node) => /glucose-chart-(value|tick)-/.test(node.props.testID ?? ""));
      expect(labels.filter((node) => node.props.testID.startsWith("glucose-chart-value-"))).toHaveLength(30);
      expect(labels.filter((node) => node.props.testID.startsWith("glucose-chart-tick-")).length).toBeGreaterThanOrEqual(4);
      for (const label of labels) {
        const style = StyleSheet.flatten(label.props.style);
        expect(style.left).toBeGreaterThanOrEqual(0);
        expect(style.left + style.width).toBeLessThanOrEqual(plotWidth);
      }
    }
  });

  it("updates axis and accessible point times when the display preference changes", () => {
    const chart = (timeFormat: "12h" | "24h") => <TimePreferencesContext.Provider value={{ timeFormat, setTimeFormat: jest.fn(), error: null }}>
      <GlucoseTrendChart measurements={readings} />
    </TimePreferencesContext.Provider>;
    act(() => { renderer = create(chart("24h")); });
    measureParent();
    const positions = renderer.root.findAllByType(Circle).map((point) => point.props.cx);
    act(() => renderer.update(chart("12h")));
    const labels = texts().filter((node) => node.props.testID?.startsWith("glucose-chart-tick-"));
    expect(labels.every((label) => /[AP]M/.test(label.props.children))).toBe(true);
    expect(renderer.root.findByProps({ testID: "glucose-chart-point-latest" }).props.accessibilityLabel).toMatch(/[AP]M/);
    expect(renderer.root.findAllByType(Circle).map((point) => point.props.cx)).toEqual(positions);
    expect(renderer.root.findAllByType(ScrollView)).toHaveLength(0);
  });

  it("opens each dot's measurement through accessible touch targets after resizing", () => {
    act(() => { renderer = create(<GlucoseTrendChart measurements={readings} />); });
    for (const width of [240, 320, 600, 1024, 240]) {
      measureParent(width);
      for (const reading of readings) {
        const target = renderer.root.findByProps({ testID: `glucose-chart-point-${reading.id}` });
        expect(target.props.accessibilityRole).toBe("button");
        expect(target.props.accessibilityLabel).toContain(`Edit glucose reading ${reading.value} mg/dL at`);
        expect(StyleSheet.flatten(target.props.style)).toMatchObject({ width: 44, height: 44 });
        act(() => target.props.onPress());
        expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/glucose/[id]", params: { id: reading.id } });
      }
    }
  });

  it("opens the nearest dot when enlarged touch targets overlap", () => {
    const measurements = [readings[0], { ...readings[0], id: "nearby", measuredAt: "2026-10-01T11:59:00Z" }];
    act(() => { renderer = create(<GlucoseTrendChart measurements={measurements} />); });
    measureParent();
    const dots = renderer.root.findAllByType(Circle);
    const target = renderer.root.findByProps({ testID: "glucose-chart-point-latest" });
    const frame = StyleSheet.flatten(target.props.style);
    // The latest point's target overlays its neighbor; tapping the neighbor's
    // actual center must navigate to that neighbor, rather than the topmost target.
    act(() => target.props.onPress({ nativeEvent: { locationX: dots[0].props.cx - frame.left, locationY: dots[0].props.cy - frame.top } }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/glucose/[id]", params: { id: "nearby" } });
    // A keyboard activation has no physical tap position and opens its own dot.
    act(() => target.props.onPress({ nativeEvent: { locationX: 0, locationY: 0, detail: 0 } }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/glucose/[id]", params: { id: "latest" } });
    act(() => renderer.update(<GlucoseTrendChart measurements={[]} />));
    expect(renderer.root.findAll((node) => node.props.testID?.startsWith("glucose-chart-point-") && node.props.onPress)).toHaveLength(0);
  });

  it("keeps a full-width chart outside the history button and preserves the card across resizing", () => {
    const history = jest.fn();
    const props = { glucoseStatus: "In range", latestMeasurement: readings[0], measurements: readings,
      onAddGlucose: jest.fn(), onViewHistory: history, preferredUnit: "mg/dL" as const, statusColor: colors.accent, target: mockTarget };
    act(() => { Dimensions.set({ window: { ...window, fontScale: 1 } }); renderer = create(<GlucoseSummaryCard {...props} />); });
    const readout = texts().find((node) => node.props.children === "120")!;
    expect(StyleSheet.flatten(readout.props.style)).toMatchObject({ fontSize: 44, lineHeight: 48, fontWeight: "900" });
    expect(readout.props.className).not.toContain("text-lg");
    const chart = renderer.root.findByType(GlucoseTrendChart);
    const action = () => renderer.root.find((node) => node.props.accessibilityLabel === "View glucose history" && typeof node.props.onPress === "function");
    for (const width of [320, 360, 412, 600, 840, 1024, 320]) {
      act(() => Dimensions.set({ window: { ...window, width, fontScale: 1 } }));
      expect(action().props.className).toContain("size-touch");
      expect(renderer.root.findByType(GlucoseTrendChart)).toBe(chart);
    }
    act(() => Dimensions.set({ window: { ...window, width: 320, fontScale: 2 } }));
    expect(action().findAllByType(GlucoseTrendChart)).toHaveLength(0);
    act(() => action().props.onPress());
    expect(history).toHaveBeenCalledTimes(1);
    act(() => Dimensions.set({ window: { ...window, width: 320, fontScale: 1 } }));
    expect(action().props.className).toContain("size-touch");
    expect(renderer.root.findByType(GlucoseTrendChart)).toBe(chart);
  });

  it("retains loading, retry and empty-state add actions", () => {
    const add = jest.fn(); const retry = jest.fn();
    const props = { glucoseStatus: null, latestMeasurement: null, measurements: [], onAddGlucose: add,
      onViewHistory: jest.fn(), preferredUnit: "mg/dL" as const, statusColor: colors.accent, target: mockTarget };
    act(() => { renderer = create(<GlucoseSummaryCard {...props} loading error="Offline" onRetry={retry} />); });
    expect(renderer.root.findAll((node) => typeof node.props.onPress === "function" && node.props.disabled)[0]?.props.disabled).toBe(true);
    act(() => renderer.update(<GlucoseSummaryCard {...props} error="Offline" onRetry={retry} />));
    act(() => renderer.root.findAll((node) => typeof node.props.onPress === "function")[0].props.onPress());
    expect(retry).toHaveBeenCalledTimes(1);
    act(() => renderer.update(<GlucoseSummaryCard {...props} />));
    act(() => renderer.root.find((node) => node.props.accessibilityLabel === "Add your first glucose measurement" && typeof node.props.onPress === "function").props.onPress());
    expect(add).toHaveBeenCalledTimes(1);
  });
});
