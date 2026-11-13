import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Dimensions, ScrollView, StyleSheet, Text, View } from "react-native";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { Container, Grid } from "../../../components/ui/Layout";
import { DashboardMetricTile } from "./DashboardMetricTile";
import { TodayScreen } from "./TodayScreen";
import { todaySummary } from "../__fixtures__/today";

jest.mock("../hooks/useTodayData", () => ({ useTodayData: () => ({ data: jest.requireActual("../__fixtures__/today").todaySummary, logs: jest.requireActual("../__fixtures__/today").todaySummary.recentLogs, isRemote: true, now: new Date(), timeZone: "Europe/Helsinki", refresh: jest.fn() }) }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../../glucose/hooks/GlucoseProvider", () => ({
  useGlucose: () => ({ measurements: [], preferredUnit: "mmol/L", target: {}, isRemote: true })
}));
jest.mock("../../glucose/hooks/useGlucoseView", () => ({
  useGlucoseNavigation: () => ({ push: jest.fn() }),
  useGlucoseView: () => ({ formatDayLabel: () => "Today", getReadingsInRange: () => null })
}));
jest.mock("../../glucose/components/GlucoseSummaryCard", () => ({ GlucoseSummaryCard: () => null }));
jest.mock("./TodayHeader", () => ({ TodayHeader: () => null }));
jest.mock("../hooks/useTodayGreeting", () => ({ useTodayGreeting: () => "Good morning" }));
jest.mock("./TodayInsightCard", () => ({ TodayInsightCard: () => null }));
jest.mock("./TodayLogSection", () => ({ TodayLogSection: () => null }));
jest.mock("./TodayNextUpCard", () => ({ TodayNextUpCard: () => null }));

describe("Today responsive migration", () => {
  let renderer: ReactTestRenderer;
  let window: ReturnType<typeof Dimensions.get>;
  beforeEach(() => { window = Dimensions.get("window"); });
  afterEach(() => {
    act(() => {
      renderer?.unmount();
      Dimensions.set({ window });
    });
  });

  it("fits metric cells at every target width and during repeated folding/resizing", () => {
    act(() => { renderer = create(<TodayScreen />); });
    const initialTiles = renderer.root.findAllByType(DashboardMetricTile);
    for (const width of [320, 360, 412, 600, 840, 1024, 600, 320]) {
      act(() => { Dimensions.set({ window: { ...window, width } }); });
      // Native onLayout supplies the real content width after gutters and max-width.
      const gutter = width >= 840 ? 40 : width >= 600 ? 32 : 24;
      const parentWidth = Math.min(width - gutter * 2, 1120);
      const grid = renderer.root.findByType(Grid);
      const measured = grid.findAllByType(View).find((node) => typeof node.props.onLayout === "function")!;
      act(() => measured.props.onLayout({ nativeEvent: { layout: { width: parentWidth } } }));
      const cells = renderer.root.findAllByType(DashboardMetricTile).map((node) => node.parent!);
      const columns = width >= 840 ? 4 : 2;
      for (const cell of cells) {
        const cellWidth = StyleSheet.flatten(cell.props.style).width as number;
        expect(cellWidth * columns + (columns - 1) * 12).toBeCloseTo(parentWidth);
        expect(cellWidth).toBeGreaterThanOrEqual(130);
      }
      expect(renderer.root.findAllByType(DashboardMetricTile)).toEqual(initialTiles);
    }
  });

  it("keeps the metric data and proportional progress bars", () => {
    act(() => { renderer = create(<TodayScreen />); });
    const labels = renderer.root.findAllByType(Text).map((node) => node.props.children);
    expect(labels).toEqual(expect.arrayContaining(["Readings in range", "Steps", "Insulin intake", "Carb intake", "60", "g"]));
    for (const value of ["60"]) {
      const readout = renderer.root.findAllByType(Text).find((node) => node.props.children === value)!;
      expect(StyleSheet.flatten(readout.props.style)).toMatchObject({ fontSize: 28, lineHeight: 36, fontWeight: "900" });
    }
    expect(renderer.root.findAllByType(DashboardMetricTile)).toHaveLength(4);
    expect(todaySummary.widgets.carbohydrate_intake.totalGrams).toBe("60");
    expect(labels).not.toEqual(expect.arrayContaining(["6,842", "1.2"]));
    const progress = renderer.root.findAllByType(View).map((node) => StyleSheet.flatten(node.props.style)?.width);
    expect(progress).toEqual(expect.arrayContaining(["60%", "30%"]));
  });

  it("bounds existing screens and uses section spacing below their content", () => {
    act(() => { renderer = create(<ScreenContainer><Text>Content</Text></ScreenContainer>); });
    expect(renderer.root.findByType(Container).props.maxWidth).toBe("reading");
    expect(StyleSheet.flatten(renderer.root.findByType(ScrollView).props.contentContainerStyle).paddingBottom).toBe(24);
    act(() => { renderer.update(<ScreenContainer scroll={false} maxWidth="form"><Text>Content</Text></ScreenContainer>); });
    expect(renderer.root.findAllByType(ScrollView)).toHaveLength(0);
    expect(renderer.root.findByType(Container).props.maxWidth).toBe("form");
    expect(renderer.root.findByType(Container).props.className).toContain("flex-1");
  });
});
