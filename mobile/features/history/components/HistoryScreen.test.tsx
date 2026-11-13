import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Dimensions, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { HistoryScreen } from "./HistoryScreen";
import { GlucoseTestProvider as GlucoseProvider } from "../../../test-utils/GlucoseTestProvider";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), useFocusEffect: (callback: () => void) => jest.requireActual("react").useEffect(callback, [callback]) }));
jest.mock("../../meals", () => ({ ...jest.requireActual("../../meals"), useAppMealBackend: () => undefined }));
jest.mock("../../../components/ScreenContainer", () => ({ ScreenContainer: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("../../../components/icons/AppIcon", () => ({ __esModule: true, default: () => null }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

describe("History local filter interactions", () => {
  let renderer: ReactTestRenderer;
  let initialWindow: ReturnType<typeof Dimensions.get>;
  const button = (label: string) => renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function");
  const press = (label: string) => act(() => button(label).props.onPress());
  const input = (label: string, value: string) => act(() => renderer.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === label)!.props.onChangeText(value));
  const rows = () => renderer.root.findAll((node) => typeof node.props.onPress === "function" && String(node.props.accessibilityLabel).startsWith("Edit glucose reading"));
  const text = (value: string) => renderer.root.findAllByType(Text).some((node) => node.props.children === value);
  beforeEach(async () => {
    initialWindow = Dimensions.get("window");
    await AsyncStorage.clear();
    await act(async () => { renderer = create(<GlucoseProvider><HistoryScreen /></GlucoseProvider>); });
  });
  afterEach(() => act(() => { renderer.unmount(); Dimensions.set({ window: initialWindow }); }));

  it("defaults to Today, combines independent filters, and preserves navigation", () => {
    expect(rows()).toHaveLength(5);
    press("History date filter"); press("Yesterday");
    expect(rows()).toHaveLength(2);
    press("History category Meals");
    expect(text("No records match these filters.")).toBe(true);
    expect(text("Yesterday")).toBe(true);
    press("History date filter"); press("Last 7 days");
    expect(button("History category Meals").props.accessibilityState.selected).toBe(true);
    expect(rows()).toHaveLength(0);
    press("History category Glucose");
    expect(rows()).toHaveLength(7);
    expect(text("Last 7 days")).toBe(true);
    act(() => rows()[0].props.onPress());
    expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/glucose/[id]" }));
  });

  it("applies custom dates only on Apply, validates ranges, and discards Cancel", () => {
    const date = (daysAgo: number) => {
      const d = new Date(); d.setDate(d.getDate() - daysAgo);
      return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
    };
    press("History category Glucose");
    press("History date filter"); press("Custom range");
    input("History start date", date(1)); input("History end date", date(1));
    press("Cancel custom range");
    expect(rows()).toHaveLength(5);
    press("History date filter"); press("Custom range");
    input("History start date", "31-02-2026");
    press("Apply custom range");
    expect(text("Enter a valid date.")).toBe(true);
    input("History start date", date(0)); input("History end date", date(-1));
    press("Apply custom range");
    expect(text("Future dates are not allowed.")).toBe(true);
    expect(rows()).toHaveLength(5);
    input("History start date", date(100)); input("History end date", date(0));
    press("Apply custom range");
    expect(text("Choose a range of 100 days or fewer.")).toBe(true);
    expect(rows()).toHaveLength(5);
    input("History start date", date(0)); input("History end date", date(1));
    press("Apply custom range");
    expect(text("End date must be on or after start date.")).toBe(true);
    input("History start date", date(1));
    press("Choose history end date");
    press(`Choose date ${date(1)}`);
    press("Apply custom range");
    expect(rows()).toHaveLength(2);
    expect(button("History category Glucose").props.accessibilityState.selected).toBe(true);
    press("History date filter"); press("Custom range");
    expect(renderer.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === "History start date")!.props.value).toBe(date(1));
    input("History start date", date(10)); press("Cancel custom range");
    expect(rows()).toHaveLength(2);
    press("History date filter"); press("Last 30 days");
    expect(rows()).toHaveLength(7);
  });

  it("keeps date drafts through resizing and places the range actions inside a bounded scroller", () => {
    press("History date filter"); press("Custom range");
    input("History start date", "12");
    const original = renderer.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === "History start date")!;
    for (const width of [320, 360, 412, 600, 840, 1024, 320]) {
      act(() => Dimensions.set({ window: { ...initialWindow, width, height: 240, fontScale: 2 } }));
      const draft = renderer.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === "History start date")!;
      expect(draft).toBe(original);
      expect(draft.props.value).toBe("12");
      expect(StyleSheet.flatten(draft.props.style)).toMatchObject({ fontSize: 14, lineHeight: 20 });
      expect(draft.props.allowFontScaling).toBe(true);
      expect(draft.props.maxFontSizeMultiplier).toBe(2);
    }
    const card = renderer.root.findAllByType(View).find((node) => node.props.accessibilityViewIsModal)!;
    expect(StyleSheet.flatten(card.props.style).maxHeight).toBe("85%");
    const scroll = card.findAllByType(ScrollView).find((node) => node.props.testID === "history-date-dialog-scroll")!;
    expect(scroll.findAll((node) => node.props.accessibilityLabel === "Apply custom range").length).toBeGreaterThan(0);
    expect(scroll.props.keyboardShouldPersistTaps).toBe("handled");
    press("Cancel custom range");
    expect(rows()).toHaveLength(5);
    act(() => rows()[0].props.onPress());
    expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/glucose/[id]" }));
  });
});
