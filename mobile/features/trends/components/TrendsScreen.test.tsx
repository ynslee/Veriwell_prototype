import { formatDateTime } from "../../../utils/time";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { StyleSheet, Text, TextInput } from "react-native";
import { Circle, Line } from "react-native-svg";
import { TrendsScreen } from "./TrendsScreen";
import type { TrendsMeasurement } from "../types";

const mockSetParams = jest.fn();
const mockSavePreferredUnit = jest.fn();
let mockChangeSettingsUnit: (unit: "mg/dL" | "mmol/L") => void;
let mockMeasurements: TrendsMeasurement[] = [];
jest.mock("expo-router", () => ({ useRouter: () => ({ setParams: mockSetParams }) }));
jest.mock("../hooks/useTrendsData", () => ({ useTrendsData: () => ({ measurements: mockMeasurements, isDemo: true, connected: true, loading: false, refreshing: false, error: null, retry: jest.fn() }) }));
jest.mock("../../glucose/hooks/GlucoseProvider", () => ({
  useGlucose: () => {
    const { useState } = jest.requireActual<typeof import("react")>("react");
    const [preferredUnit, setPreferredUnit] = useState<"mg/dL" | "mmol/L">("mg/dL");
    mockChangeSettingsUnit = setPreferredUnit;
    return { preferredUnit, setPreferredUnit: (unit: "mg/dL" | "mmol/L") => {
      mockSavePreferredUnit(unit);
      setPreferredUnit(unit);
    } };
  }
}));
jest.mock("../../../components/ScreenContainer", () => ({ ScreenContainer: ({ children }: { children: React.ReactNode }) => children }));

const dateText = (daysAgo: number) => {
  const date = new Date(); date.setDate(date.getDate() - daysAgo);
  return `${String(date.getDate()).padStart(2, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${date.getFullYear()}`;
};
const record = (id: string, daysAgo: number, value = 108): TrendsMeasurement => {
  const date = new Date(); date.setDate(date.getDate() - daysAgo); date.setHours(0, 0, 0, 0);
  return { id, value, unit: "mg/dL", context: "fasting", measuredAt: date.toISOString() };
};

describe("Review Trends", () => {
  let renderer: ReactTestRenderer;
  const press = (label: string) => act(() => renderer.root.findAll((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function")[0].props.onPress());
  const text = (value: string) => renderer.root.findAllByType(Text).some((node) => (Array.isArray(node.props.children) ? node.props.children.join("") : node.props.children) === value);
  const input = (field: string, value: string) => act(() => renderer.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === field)!.props.onChangeText(value));
  const hasLabel = (label: string) => renderer.root.findAll((node) => node.props.accessibilityLabel === label).length > 0;
  beforeEach(() => {
    jest.useFakeTimers();
    mockMeasurements = [record("today", 0), record("duplicate", 0), record("twoWeeks", 10, 144), record("twoMonths", 60, 180)];
    act(() => { renderer = create(<TrendsScreen />); });
    act(() => renderer.root.findByProps({ testID: "scatter-viewport" }).props.onLayout({ nativeEvent: { layout: { width: 300 } } }));
  });
  afterEach(() => { act(() => renderer.unmount()); jest.useRealTimers(); });

  it("renders scatter points without connections and exposes every overlapping reading", () => {
    expect(text("Last 7 days")).toBe(true);
    expect(hasLabel("Measurements: 2")).toBe(true);
    expect(renderer.root.findAllByType(Line).every((line) => line.props.y1 === line.props.y2)).toBe(true);
    for (const circle of renderer.root.findAllByType(Circle)) {
      expect(circle.props.onPress).toBeUndefined();
      expect(circle.props.accessible).toBeUndefined();
    }
    for (const id of ["today", "duplicate"]) {
      const pointButtons = renderer.root.findAll((node) => node.props.testID === `scatter-hit-${id}` && typeof node.props.onPress === "function");
      expect(pointButtons.length).toBeGreaterThan(0);
      expect(pointButtons.every((node) => node.props.accessibilityRole === "button")).toBe(true);
    }
    const hit = renderer.root.findAll((node) => String(node.props.accessibilityLabel).startsWith("Reading 108 mg/dL") && typeof node.props.onPress === "function")[0];
    expect(hit.props.style).toMatchObject({ position: "absolute", width: 44, height: 44, zIndex: 1 });
    act(() => hit.props.onPress({ nativeEvent: { locationX: 22, locationY: 22 } }));
    expect(text("Reading 1 of 2")).toBe(true);
    expect(renderer.root.findAll((node) => node.props.testID === "scatter-tooltip").length).toBeGreaterThan(0);
    expect(text("Fasting")).toBe(true);
    press("Next glucose point");
    expect(text("Reading 2 of 2")).toBe(true);
    press("Previous glucose point");
    expect(text("Reading 1 of 2")).toBe(true);
    press("Review History");
    expect(mockSetParams).toHaveBeenCalledWith({ view: "history" });
  });

  it("updates every summary, context, chart and activity when the range and unit change", () => {
    press("Trends date filter"); press("Last 14 days");
    expect(hasLabel("Measurements: 3")).toBe(true);
    expect(hasLabel("Average: 120 mg/dL")).toBe(true);
    press("Trends date filter"); press("Last 30 days");
    expect(hasLabel("Measurements: 3")).toBe(true);
    press("Trends date filter"); press("Last 90 days");
    expect(hasLabel("Measurements: 4")).toBe(true);
    expect(hasLabel("Average: 135 mg/dL")).toBe(true);
    act(() => mockChangeSettingsUnit("mmol/L"));
    expect(hasLabel("Average: 7.5 mmol/L")).toBe(true);
    expect(mockMeasurements[0].value).toBe(108);
    expect(mockMeasurements[0].unit).toBe("mg/dL");
  });

  it("rounds display values only after calculation, including selected readings in both units", () => {
    mockMeasurements = [record("fraction-a", 0, 112.49), record("fraction-b", 0, 112.5)];
    const original = JSON.stringify(mockMeasurements);
    act(() => renderer.update(<TrendsScreen />));
    // Rounding each input first would incorrectly display an average of 113.
    expect(hasLabel("Average: 112 mg/dL")).toBe(true);
    expect(hasLabel("Lowest: 112 mg/dL")).toBe(true);
    expect(hasLabel("Highest: 113 mg/dL")).toBe(true);
    press("Next glucose point");
    expect(text("112 mg/dL")).toBe(true);
    expect(hasLabel(`Reading 112 mg/dL, ${formatDateTime(mockMeasurements[0].measuredAt, "24h")}, Fasting`)).toBe(true);
    act(() => mockChangeSettingsUnit("mmol/L"));
    expect(hasLabel("Average: 6.2 mmol/L")).toBe(true);
    expect(text("6.2 mmol/L")).toBe(true);
    expect(hasLabel("Lowest: 6.2 mmol/L")).toBe(true);
    expect(hasLabel("Highest: 6.3 mmol/L")).toBe(true);
    press("Next glucose point");
    expect(text("6.3 mmol/L")).toBe(true);
    expect(JSON.stringify(mockMeasurements)).toBe(original);
  });

  it("preserves selection during parent resizing and fits the measured tooltip", () => {
    press("Next glucose point");
    for (const width of [240, 320, 412, 600, 840, 1024, 240]) {
      act(() => renderer.root.findByProps({ testID: "scatter-viewport" }).props.onLayout({ nativeEvent: { layout: { width } } }));
      for (const height of [100, 220]) {
        act(() => renderer.root.findByProps({ testID: "scatter-tooltip" }).props.onLayout({ nativeEvent: { layout: { height } } }));
        const tooltip = StyleSheet.flatten(renderer.root.findByProps({ testID: "scatter-tooltip" }).props.style);
        const plot = renderer.root.findByProps({ testID: "glucose-scatter-plot" });
        expect(plot.props.width).toBe(width);
        expect(tooltip.left).toBeGreaterThanOrEqual(8);
        expect(tooltip.left + tooltip.width).toBeLessThanOrEqual(width - 8);
        expect(tooltip.top + height).toBeLessThanOrEqual(plot.props.height - 8);
        expect(text("Reading 1 of 2")).toBe(true);
      }
    }
  });

  it("follows Settings unit changes even after using the Trends unit controls", () => {
    press("Trends date filter"); press("Last 90 days");
    press("Next glucose point");
    act(() => mockChangeSettingsUnit("mmol/L"));
    expect(hasLabel("Use mg/dL for glucose")).toBe(false);
    expect(hasLabel("Use mmol/L for glucose")).toBe(false);
    expect(mockSavePreferredUnit).not.toHaveBeenCalled();
    expect(hasLabel("Average: 7.5 mmol/L")).toBe(true);
    act(() => mockChangeSettingsUnit("mg/dL"));
    expect(hasLabel("Average: 135 mg/dL")).toBe(true);
    expect(hasLabel("Lowest: 108 mg/dL")).toBe(true);
    expect(hasLabel("Highest: 180 mg/dL")).toBe(true);
    expect(text("180 mg/dL")).toBe(true);
    expect(text("Last 90 days")).toBe(true);
    expect(text("Reading 1 of 4")).toBe(true);
    act(() => mockChangeSettingsUnit("mmol/L"));
    expect(hasLabel("Average: 7.5 mmol/L")).toBe(true);
    expect(text("10.0 mmol/L")).toBe(true);
  });

  it("toggles stable IDs, switches readings, dismisses on background and clears removed selections", () => {
    const dot = (id: string) => renderer.root.findAll((node) => node.props.testID === `scatter-hit-${id}` && typeof node.props.onPress === "function")[0];
    const tooltip = () => renderer.root.findAll((node) => node.props.testID === "scatter-tooltip").length > 0;
    act(() => dot("today").props.onPress()); expect(tooltip()).toBe(true);
    act(() => dot("today").props.onPress()); expect(tooltip()).toBe(false);
    act(() => dot("today").props.onPress());
    act(() => dot("duplicate").props.onPress()); expect(text("Reading 2 of 2")).toBe(true);
    act(() => renderer.root.findAll((node) => node.props.testID === "scatter-background" && node.props.onPress)[0].props.onPress());
    expect(tooltip()).toBe(false);
    act(() => dot("today").props.onPress());
    mockMeasurements = mockMeasurements.filter((p) => p.id !== "today");
    act(() => renderer.update(<TrendsScreen />)); expect(tooltip()).toBe(false);
    mockMeasurements = [...mockMeasurements, record("today", 0)];
    act(() => renderer.update(<TrendsScreen />)); expect(tooltip()).toBe(false);
    act(() => dot("today").props.onPress());
    press("Trends date filter"); press("Last 14 days"); expect(tooltip()).toBe(false);
  });

  it("shows the actual scale and a temporary notice only after range-dependent scale changes", () => {
    expect(text("Chart scale adjusted to fit readings")).toBe(false);
    mockMeasurements = [record("today", 0, 110), record("old", 10, 350)];
    act(() => renderer.update(<TrendsScreen />));
    expect(text("Glucose scale: 80–140 mg/dL")).toBe(true);
    expect(text("Chart scale adjusted to fit readings")).toBe(false);
    press("Trends date filter"); press("Last 14 days");
    expect(text("Chart scale adjusted to fit readings")).toBe(true);
    act(() => jest.advanceTimersByTime(3000));
    expect(text("Chart scale adjusted to fit readings")).toBe(false);
    press("Trends date filter"); press("Last 30 days");
    expect(text("Chart scale adjusted to fit readings")).toBe(false);
    press("Trends date filter"); press("Last 7 days");
    expect(text("Chart scale adjusted to fit readings")).toBe(true);
    press("Trends date filter"); press("Last 14 days");
    act(() => jest.advanceTimersByTime(3000));
    expect(text("Chart scale adjusted to fit readings")).toBe(false);
  });

  it("shows primary context counts and limited-data copy without progress bars when comparisons are off", () => {
    act(() => renderer.root.findAll((node) => node.props.accessibilityRole === "switch" && node.props.onPress)[0].props.onPress());
    expect(text("Average glucose for each recorded context during the selected period.")).toBe(true);
    expect(text("Few measurements are available for each context. These averages may not represent usual glucose patterns.")).toBe(false);
    expect(renderer.root.findAll((node) => node.props.className?.includes("bg-primary") && node.props.style?.width)).toHaveLength(0);
    mockMeasurements = [record("other", 0)]; mockMeasurements[0].context = "other";
    act(() => renderer.update(<TrendsScreen />));
    expect(text("No readings in the primary contexts during this period.")).toBe(true);
    expect(hasLabel("Average: 108 mg/dL")).toBe(true);
  });

  it.each([[2, 5, false], [3, 3, true], [5, 5, true]] as const)("uses neutral comparison copy for %s and %s readings", (currentCount, previousCount, showDifference) => {
    mockMeasurements = [
      ...Array.from({ length: currentCount }, (_, i) => record(`current-${i}`, i % 3, 126)),
      ...Array.from({ length: previousCount }, (_, i) => record(`previous-${i}`, 7 + i % 3, 144))
    ];
    act(() => renderer.update(<TrendsScreen />));
    expect(text("18 mg/dL lower than previous period")).toBe(showDifference);
    expect(text("The number or timing of readings differs between periods, so the averages may not be directly comparable.")).toBe(false);
    expect(text("Few measurements are available for each context. These averages may not represent usual glucose patterns.")).toBe(false);
    if (currentCount >= 3) {
      mockMeasurements = mockMeasurements.map((reading) => ({ ...reading, value: 144 }));
      act(() => renderer.update(<TrendsScreen />));
      expect(text("No change from previous period")).toBe(true);
      mockMeasurements = mockMeasurements.map((reading) => ({ ...reading, value: reading.id.startsWith("current") ? 162 : 144 }));
      act(() => renderer.update(<TrendsScreen />));
      expect(text("18 mg/dL higher than previous period")).toBe(true);
    }
  });

  it("compares each context using its own data and hides comparison details when toggled off", () => {
    const contextRecords = (context: string, count: number, days: number, previous = false) => Array.from({ length: count }, (_, i) => ({ ...record(`${context}-${previous}-${i}`, (previous ? 7 : 0) + i % days, previous ? 144 : 126), context }));
    mockMeasurements = [
      ...contextRecords("fasting", 7, 6), ...contextRecords("fasting", 6, 5, true),
      ...contextRecords("before_meal", 8, 5), ...contextRecords("before_meal", 2, 2, true),
      ...contextRecords("after_meal", 5, 4), ...contextRecords("after_meal", 4, 3, true),
      ...contextRecords("bedtime", 3, 3), ...contextRecords("other", 20, 6)
    ];
    act(() => renderer.update(<TrendsScreen />));
    const toggle = () => renderer.root.findAll((node) => node.props.accessibilityRole === "switch" && node.props.onPress)[0];
    expect(toggle().props.accessibilityState.checked).toBe(true);
    expect(text("Average glucose for each recorded context during the selected period.")).toBe(true);
    const row = (key: string) => renderer.root.findAll((node) => node.props.testID === `context-comparison-${key}`)[0];
    const change = (key: string) => row(key).findAll((node) => node.props.testID === `context-change-${key}`);
    expect(change("fasting")[0].props.weight).toBe("semibold");
    expect(change("fasting")[0].props.children).toBe("18 mg/dL lower");
    expect(change("before_meal")).toHaveLength(0);
    expect(change("after_meal")[0].props.weight).toBe("regular");
    expect(change("bedtime")).toHaveLength(0);
    expect(text("Limited comparison")).toBe(true);
    expect(row("before_meal").findAllByType(Text).some((node) => node.props.children === "Limited comparison")).toBe(false);
    expect(hasLabel("Fasting current average: 126 mg/dL")).toBe(true);
    act(() => mockChangeSettingsUnit("mmol/L"));
    expect(hasLabel("Fasting current average: 7.0 mmol/L")).toBe(true);
    expect(hasLabel("Fasting previous average: 8.0 mmol/L")).toBe(true);
    act(() => toggle().props.onPress());
    expect(renderer.root.findAll((node) => node.props.testID === "context-comparison-fasting")).toHaveLength(0);
    expect(text("Average glucose for each recorded context during the selected period.")).toBe(true);
  });

  it("shows one-day averages without a change indicator and retains previous-only context data", () => {
    mockMeasurements = [
      ...Array.from({ length: 5 }, (_, i) => record(`current-${i}`, 0, 126)),
      ...Array.from({ length: 5 }, (_, i) => record(`previous-${i}`, 7 + i % 3, 144)),
      { ...record("bedtime-previous", 8, 118), context: "bedtime" }
    ];
    act(() => renderer.update(<TrendsScreen />));
    expect(renderer.root.findAll((node) => node.props.testID === "context-change-fasting")).toHaveLength(0);
    expect(hasLabel("Fasting current average: 126 mg/dL")).toBe(true);
    expect(hasLabel("Fasting previous average: 144 mg/dL")).toBe(true);
    expect(text("Readings are concentrated on too few days. More recording days are needed for a preliminary comparison.")).toBe(false);
    expect(text("Readings in one or more contexts were recorded across too few days to assess a consistent pattern.")).toBe(true);
    expect(text("Limited comparison")).toBe(true);
    expect(hasLabel("Bedtime previous average: 118 mg/dL")).toBe(true);
    press("Trends date filter"); press("Last 14 days");
    expect(renderer.root.findAll((node) => node.props.testID === "context-change-fasting")).toHaveLength(0);
    expect(text("Limited comparison")).toBe(true);
  });

  it("shows the large average and a contextual limited-comparison information card", () => {
    mockMeasurements = [
      ...Array.from({ length: 6 }, (_, i) => record(`current-${i}`, i % 5, 125)),
      record("previous-single", 8, 108)
    ];
    act(() => renderer.update(<TrendsScreen />));
    expect(hasLabel("Average: 125 mg/dL")).toBe(true);
    expect(text("6 readings across 5 recording days.")).toBe(true);
    expect(text("Previous period: 108 mg/dL · 1 reading across 1 recording day.")).toBe(true);
    const callout = renderer.root.findAll((node) => node.props.testID === "average-comparison-callout")[0];
    const calloutText = callout.findAllByType(Text).map((node) => node.props.children);
    expect(calloutText).toContain("Limited comparison");
    expect(calloutText.join(" ")).not.toContain("The previous period has only one reading.");
    press("About average glucose comparison");
    const explanation = callout.findAllByType(Text).map((node) => node.props.children).join(" ");
    expect(explanation).toContain("The previous period has only one reading, so there isn't enough data for a meaningful comparison.");
    expect(explanation).not.toContain("The number or timing of readings differs between periods");
    press("About average glucose comparison");
    expect(callout.findAllByType(Text).map((node) => node.props.children).join(" ")).not.toContain("The previous period has only one reading.");
    press("About average glucose comparison");
    press("Dismiss About average glucose comparison");
    expect(hasLabel("Dismiss About average glucose comparison")).toBe(false);
    mockMeasurements = [
      ...Array.from({ length: 6 }, (_, i) => record(`current-${i}`, i % 5, 125)),
      ...Array.from({ length: 6 }, (_, i) => record(`previous-${i}`, 7 + i % 5, 125))
    ];
    act(() => renderer.update(<TrendsScreen />));
    expect(renderer.root.findAll((node) => node.props.testID === "average-comparison-callout")).toHaveLength(0);
  });

  it("reveals general context guidance only on demand and keeps the comparison toggle independent", () => {
    const guidance = "These averages describe recorded measurements, not overall glucose control. Comparisons may be less informative when few readings are available.";
    expect(text(guidance)).toBe(false);
    press("About glucose context averages");
    expect(text(guidance)).toBe(true);
    press("Close About glucose context averages");
    expect(text(guidance)).toBe(false);
    expect(text("Limited comparison")).toBe(true);
    expect(renderer.root.findAllByType(Text).some((node) => typeof node.props.children === "string" && node.props.children.includes("Limited data for comparison. More readings across different days are needed to identify a consistent pattern."))).toBe(true);
    act(() => renderer.root.findAll((node) => node.props.accessibilityRole === "switch" && node.props.onPress)[0].props.onPress());
    expect(hasLabel("About context comparisons")).toBe(false);
    expect(text("Limited data for comparison. More readings across different days are needed to identify a consistent pattern.")).toBe(false);
  });

  it("shows one shared limitation while retaining previous values and counts for sparse contexts", () => {
    mockMeasurements = ["fasting", "before_meal", "after_meal", "bedtime"].flatMap((context, index) => [
      { ...record(`${context}-current`, 0, 118), context },
      ...(index < 3 ? [0, 1].map((day) => ({ ...record(`${context}-previous-${day}`, 7 + day, 125), context })) : [])
    ]);
    act(() => renderer.update(<TrendsScreen />));
    const rows = renderer.root.findAll((node) => typeof node.type === "function" && node.props.row?.key);
    for (const row of rows) {
      expect(row.findAll((node) => node.props.accessibilityLabel?.startsWith("About "))).toHaveLength(0);
      expect(row.findAll((node) => node.props.testID?.startsWith("context-change-"))).toHaveLength(0);
    }
    const summary = renderer.root.findAll((node) => node.props.testID === "context-comparison-summary" && typeof node.type === "string");
    expect(summary).toHaveLength(1);
    expect(summary[0].findAllByType(Text).filter((node) => node.props.children === "Limited data for comparison. More readings across different days are needed to identify a consistent pattern.")).toHaveLength(1);
    expect(hasLabel("Fasting current average: 118 mg/dL")).toBe(true);
    expect(hasLabel("Fasting previous average: 125 mg/dL")).toBe(true);
    expect(text("· 2 readings")).toBe(true);
    expect(text("No previous data")).toBe(true);
    expect(text("Limited data for comparison. More readings across different days are needed to identify a consistent pattern.")).toBe(true);
    act(() => renderer.root.findAll((node) => node.props.accessibilityRole === "switch" && node.props.onPress)[0].props.onPress());
    expect(hasLabel("About context comparisons")).toBe(false);
    expect(hasLabel("Fasting previous average: 125 mg/dL")).toBe(false);
    expect(text("No previous data")).toBe(false);
  });

  it("validates custom dates, preserves the applied range on Cancel, and recovers from empty results", () => {
    press("Trends date filter"); press("Custom range");
    input("Trends start date", "bad"); press("Apply custom range");
    expect(text("Enter a valid date.")).toBe(true);
    input("Trends start date", dateText(1)); input("Trends end date", dateText(1));
    press("Cancel custom range");
    expect(hasLabel("Measurements: 2")).toBe(true);
    press("Trends date filter"); press("Custom range");
    input("Trends start date", dateText(1)); input("Trends end date", dateText(1));
    press("Apply custom range");
    expect(text("No glucose measurements recorded for this period.")).toBe(true);
    expect(hasLabel("Average: —")).toBe(true);
    expect(hasLabel("Measurements: 0")).toBe(true);
    press("Show last 90 days");
    expect(hasLabel("Measurements: 4")).toBe(true);
  });
});
