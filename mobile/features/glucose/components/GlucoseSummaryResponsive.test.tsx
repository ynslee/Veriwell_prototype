import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Dimensions, StyleSheet, Text as NativeText, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { colors } from "../../../constants/tokens";
import type { GlucoseMeasurement, GlucoseTarget, GlucoseUnit } from "../types";
import { GlucoseSummaryCard } from "./GlucoseSummaryCard";
import { GlucoseTrendChart } from "./GlucoseTrendChart";

let mockUnit: GlucoseUnit = "mg/dL";
const mockTarget: GlucoseTarget = { low: 70, high: 180, unit: "mg/dL" };
jest.mock("../hooks/GlucoseProvider", () => ({ useGlucose: () => ({ preferredUnit: mockUnit, target: mockTarget }) }));
jest.mock("../hooks/useGlucoseView", () => ({
  useGlucoseView: () => ({
    convertGlucose: (value: number, from: string, to: string) => from === to ? value : to === "mg/dL" ? value * 18 : value / 18,
    formatGlucose: (value: number, unit: string) => unit === "mg/dL" ? String(Math.round(value)) : value.toFixed(1),
    formatGlucoseTarget: () => "70–180 mg/dL",
    formatTime: (value: string) => value.slice(11, 16),
    formatMeasurementValue: (measurement: GlucoseMeasurement) => String(measurement.value),
    getGlucoseTarget: (unit: string, target: GlucoseTarget) => unit === "mg/dL" ? target : { low: target.low / 18, high: target.high / 18 },
    getGlucoseStatus: (measurement: GlucoseMeasurement) => measurement.value >= 70 && measurement.value <= 180 ? "In range" : "High"
  })
}));
function measurement(id: string, value: number, hour: string): GlucoseMeasurement {
  const date = `2026-10-01T${hour}:00:00.000Z`;
  return { id, value, measuredAt: date, unit: "mg/dL", context: "fasting", source: "manual", createdAt: date, updatedAt: date };
}
const readings = [measurement("latest", 120, "12"), measurement("high", 220, "10"), measurement("old", 90, "09")];

describe("glucose summary responsive migration", () => {
  let renderer: ReactTestRenderer;
  let window: ReturnType<typeof Dimensions.get>;
  beforeEach(() => { mockUnit = "mg/dL"; window = Dimensions.get("window"); });
  afterEach(() => act(() => { renderer?.unmount(); Dimensions.set({ window }); }));
  const texts = () => renderer.root.findAllByType(NativeText);

  it("keeps the same time-weighted data, status colors and target lines", () => {
    act(() => { renderer = create(<GlucoseTrendChart measurements={readings} />); });
    const circles = renderer.root.findAllByType(Circle);
    expect(circles.map((node) => node.props.fill)).toEqual([colors.accent, colors.danger, colors.accent]);
    expect(circles[0].props.cx).toBe(7);
    expect(circles[2].props.cx).toBe(149);
    expect((circles[1].props.cx - circles[0].props.cx) / (circles[2].props.cx - circles[0].props.cx)).toBeCloseTo(1 / 3);
    expect(renderer.root.findAllByType(Path)).toHaveLength(1);
    expect(renderer.root.findAllByType(Line).filter((node) => node.props.strokeDasharray)).toHaveLength(2);
    expect(texts().map((node) => node.props.children)).toEqual(expect.arrayContaining(["70", "180", "09:00", "12:00"]));
    for (const circle of circles) {
      expect(circle.props.cx).toBeGreaterThanOrEqual(circle.props.r + circle.props.strokeWidth / 2);
      expect(circle.props.cx).toBeLessThanOrEqual(156 - circle.props.r - circle.props.strokeWidth / 2);
      expect(circle.props.cy).toBeGreaterThanOrEqual(12);
      expect(circle.props.cy).toBeLessThanOrEqual(92);
    }
  });

  it("positions native labels from actual parent layout on resize and lets font measurements shrink again", () => {
    act(() => { renderer = create(<GlucoseTrendChart measurements={readings} />); });
    const targets = () => texts().filter((node) => typeof node.props.onLayout === "function");
    const layoutText = (width: number, height: number) => act(() => {
      targets().forEach((node) => node.props.onLayout({ nativeEvent: { layout: { width, height } } }));
    });
    for (const plotHeight of [70, 104, 52, 104]) {
      act(() => renderer.root.findByProps({ testID: "glucose-trend-plot" }).props.onLayout({ nativeEvent: { layout: { height: plotHeight } } }));
      const bounds = targets().map((node) => StyleSheet.flatten(node.props.style).top as number);
      expect(bounds[0]).toBeLessThan(bounds[1]);
      for (const top of bounds) expect(top).toBeLessThan(plotHeight);
      expect(renderer.root.findByType(Svg).props.viewBox).toBe("0 0 156 104");
    }
    layoutText(48, 34);
    expect(renderer.root.findAllByType(View).some((node) => StyleSheet.flatten(node.props.style)?.paddingVertical === 17)).toBe(true);
    layoutText(24, 17);
    expect(renderer.root.findAllByType(View).some((node) => StyleSheet.flatten(node.props.style)?.paddingVertical === 8.5)).toBe(true);
    for (const label of targets()) {
      expect(label.props.allowFontScaling).toBe(true);
      expect(label.props.maxFontSizeMultiplier).toBe(2);
    }
  });

  it("handles empty, single and equal-timestamp readings without invalid plot coordinates", () => {
    act(() => { renderer = create(<GlucoseTrendChart measurements={[]} />); });
    expect(renderer.root.findAllByType(Circle)).toHaveLength(0);
    for (const measurements of [[readings[0]], [readings[0], { ...readings[1], measuredAt: readings[0].measuredAt }]]) {
      act(() => renderer.update(<GlucoseTrendChart measurements={measurements} />));
      for (const point of renderer.root.findAllByType(Circle)) {
        expect(point.props.cx).toBe(78);
        expect(Number.isFinite(point.props.cy)).toBe(true);
      }
    }
    mockUnit = "mmol/L";
    act(() => renderer.update(<GlucoseTrendChart measurements={readings} />));
    expect(texts().map((node) => node.props.children)).toEqual(expect.arrayContaining(["3.9", "10.0"]));
  });

  it("stacks live for larger system text, preserves the card and history action across window widths", () => {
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
      expect(action().props.className).toContain("basis-1/2");
      expect(renderer.root.findByType(GlucoseTrendChart)).toBe(chart);
    }
    act(() => Dimensions.set({ window: { ...window, width: 320, fontScale: 2 } }));
    expect(action().props.className).toContain("basis-full");
    act(() => action().props.onPress());
    expect(history).toHaveBeenCalledTimes(1);
    act(() => Dimensions.set({ window: { ...window, width: 320, fontScale: 1 } }));
    expect(action().props.className).toContain("basis-1/2");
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
