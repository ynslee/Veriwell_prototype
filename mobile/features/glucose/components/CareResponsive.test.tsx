import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Dimensions, StyleSheet, Switch, Text } from "react-native";

import { GlucoseTestProvider } from "../../../test-utils/GlucoseTestProvider";
import { glucoseTestMeasurements } from "../../../test-utils/glucoseFixtures";
import { CareScreen } from "./CareScreen";
import { GlucoseHistoryRow } from "./GlucoseHistoryRow";

const mockPush = jest.fn();
jest.mock("../../today", () => ({ DailyCarbohydrateLimitSetting: () => null }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../../../components/icons/AppIcon", () => ({ __esModule: true, default: () => null }));

describe("Care and shared history row migration", () => {
  let renderer: ReactTestRenderer;
  let initialWindow: ReturnType<typeof Dimensions.get>;
  beforeEach(async () => { initialWindow = Dimensions.get("window"); await AsyncStorage.clear(); });
  afterEach(() => act(() => { renderer?.unmount(); Dimensions.set({ window: initialWindow }); }));
  const button = (label: string) => renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function");
  const toggle = (label: string) => renderer.root.findAllByType(Switch).find((node) => node.props.accessibilityLabel === label)!;

  it("retains toggle values and navigation while resizing and changing preferred units", async () => {
    const signOut = jest.fn();
    await act(async () => { renderer = create(<GlucoseTestProvider><CareScreen onSignOut={signOut} /></GlucoseTestProvider>); });
    act(() => {
      toggle("Notifications setting").props.onValueChange(false);
      toggle("Meals and foods setting").props.onValueChange(true);
    });
    await act(async () => { button("Use mg/dL for glucose").props.onPress(); });
    const original = toggle("Notifications setting");
    for (const width of [320, 360, 412, 600, 840, 1024, 320]) {
      act(() => Dimensions.set({ window: { ...initialWindow, width, height: 320, fontScale: 2 } }));
      expect(toggle("Notifications setting")).toBe(original);
      expect(toggle("Notifications setting").props.value).toBe(false);
      expect(toggle("Meals and foods setting").props.value).toBe(true);
      expect(button("Use mg/dL for glucose").props.accessibilityState.selected).toBe(true);
    }
    act(() => button("Target range, Edit").props.onPress());
    expect(mockPush).toHaveBeenCalledWith("/glucose/target");
    act(() => button("Medications, Open").props.onPress());
    expect(mockPush).toHaveBeenCalledWith("/medications");
    const signOutButton = renderer.root.find((node) => node.props.onPress === signOut);
    act(() => signOutButton.props.onPress());
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("preserves numeric typography and both row action labels", async () => {
    const measurement = glucoseTestMeasurements[0];
    const onPress = jest.fn();
    const row = (readOnly: boolean) => <GlucoseTestProvider><GlucoseHistoryRow measurement={measurement} showLine={false} onPress={onPress} readOnly={readOnly} /></GlucoseTestProvider>;
    await act(async () => { renderer = create(row(false)); });
    const readout = renderer.root.findAllByType(Text).find((node) => Array.isArray(node.props.children) && node.props.children.includes("mmol/L"))!;
    expect(StyleSheet.flatten(readout.props.style)).toMatchObject({ fontSize: 14, lineHeight: 20, fontWeight: "900" });
    expect(readout.props.allowFontScaling).toBe(true);
    expect(readout.props.maxFontSizeMultiplier).toBe(2);
    act(() => button(`Edit glucose reading ${measurement.id}`).props.onPress());
    await act(async () => renderer.update(row(true)));
    act(() => button(`View glucose reading ${measurement.id}`).props.onPress());
    expect(onPress).toHaveBeenCalledTimes(2);
  });
});
