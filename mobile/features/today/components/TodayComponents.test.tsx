import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Dimensions, StyleSheet, Text } from "react-native";

import { GlucoseTestProvider } from "../../../test-utils/GlucoseTestProvider";
import { glucoseTestMeasurements } from "../../../test-utils/glucoseFixtures";
import { TodayHeader } from "./TodayHeader";
import { TodayLogSection } from "./TodayLogSection";
import { TodayScreen } from "./TodayScreen";
import { todaySummary } from "../__fixtures__/today";
import type { TodayLog } from "../types";

const mockPush = jest.fn();
jest.mock("../hooks/useTodayData", () => ({ useTodayData: () => ({ data: jest.requireActual("../__fixtures__/today").todaySummary, logs: jest.requireActual("../__fixtures__/today").todaySummary.recentLogs, isRemote: true, now: new Date(), timeZone: "Europe/Helsinki", refresh: jest.fn() }) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../../../components/icons/AppIcon", () => ({ __esModule: true, default: () => null }));
jest.mock("../../auth/hooks/AuthProvider", () => ({ useAuth: () => ({ profile: { displayName: "Dorian" } }) }));

describe("Today supporting components", () => {
  let renderer: ReactTestRenderer;
  let initialWindow: ReturnType<typeof Dimensions.get>;
  beforeEach(() => { initialWindow = Dimensions.get("window"); });
  afterEach(() => act(() => { renderer?.unmount(); Dimensions.set({ window: initialWindow }); }));
  const press = (label: string) => act(() => {
    renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function").props.onPress();
  });

  it("preserves the open health-area menu through resizing and keeps selection behavior", async () => {
    await act(async () => { renderer = create(<GlucoseTestProvider><TodayScreen /></GlucoseTestProvider>); });
    press("Open health area menu");
    const originalHeader = renderer.root.findByType(TodayHeader);
    expect(originalHeader.props.greeting).toMatch(/^Good (morning|afternoon|evening), Dorian$/);
    expect(originalHeader.findAllByType(Text).some((node) => node.props.children === originalHeader.props.greeting)).toBe(true);
    for (const width of [320, 360, 412, 600, 840, 1024, 320]) {
      act(() => Dimensions.set({ window: { ...initialWindow, width, height: 320, fontScale: 2 } }));
      expect(renderer.root.findByType(TodayHeader)).toBe(originalHeader);
      expect(originalHeader.props.isDashboardMenuOpen).toBe(true);
      const options = renderer.root.findAll((node) => node.props.accessibilityRole === "menuitem" && typeof node.props.onPress === "function");
      expect(options).toHaveLength(5);
    }
    press("Health area Glucose");
    expect(originalHeader.props.isDashboardMenuOpen).toBe(false);
    expect(mockPush).not.toHaveBeenCalled();
    press("Open health area menu"); press("Health area Medication");
    expect(mockPush).toHaveBeenCalledWith("/medications");
    expect(originalHeader.props.isDashboardMenuOpen).toBe(false);
    expect(renderer.root.findAll((node) => node.props.accessibilityLabel === "Open coach")).toHaveLength(0);
    expect(renderer.root.findAllByType(Text).some(node => node.props.children === "Rice bowl")).toBe(true);
  });

  it("keeps two recent log readings, numeric typography and history/detail actions", async () => {
    const history = jest.fn();
    const measurements = glucoseTestMeasurements.slice(0, 2);
    const logs: TodayLog[] = [todaySummary.recentLogs[1], ...measurements.map(m => ({ kind: "glucose" as const, id: m.id, occurredAt: m.measuredAt, value: String(m.value), unit: m.unit, context: m.context }))];
    await act(async () => { renderer = create(<GlucoseTestProvider>
      <TodayLogSection logs={logs} onOpenHistory={history} />
    </GlucoseTestProvider>); });
    const rows = renderer.root.findAll((node) => node.props.accessibilityLabel?.startsWith("Glucose measurement ") && typeof node.props.onPress === "function");
    expect(rows).toHaveLength(2);
    const value = rows[0].findAllByType(Text).find((node) => typeof node.props.children === "string" && node.props.children.includes("mmol/L"))!;
    expect(StyleSheet.flatten(value.props.style)).toMatchObject({ fontSize: 16, lineHeight: 24, fontWeight: "900" });
    expect(value.props.allowFontScaling).toBe(true);
    act(() => rows[0].props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/glucose/[id]", params: { id: measurements[0].id } });
    press("View meal Rice bowl");
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/meals/[id]", params: { id: todaySummary.recentLogs[1].id } });
    expect(renderer.root.findAllByType(Text).some(node => node.props.children === "See all")).toBe(true);
    press("See all glucose history");
    expect(history).toHaveBeenCalledTimes(1);
    expect(renderer.root.findAllByType(Text).some(node => node.props.children === "Rice bowl")).toBe(true);
    expect(renderer.root.findAll((node) => node.props.accessibilityLabel?.startsWith("Breakfast,"))).toHaveLength(0);
  });
});
