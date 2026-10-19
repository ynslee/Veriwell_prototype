import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text, TextInput } from "react-native";
import { HistoryScreen } from "./HistoryScreen";
import { GlucoseProvider } from "../../glucose/hooks/GlucoseProvider";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("../../../components/ScreenContainer", () => ({ ScreenContainer: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("../../../components/icons/AppIcon", () => ({ __esModule: true, default: () => null }));

describe("History local filter interactions", () => {
  let renderer: ReactTestRenderer;
  const button = (label: string) => renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function");
  const press = (label: string) => act(() => button(label).props.onPress());
  const input = (label: string, value: string) => act(() => renderer.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === label)!.props.onChangeText(value));
  const rows = () => renderer.root.findAll((node) => typeof node.props.onPress === "function" && String(node.props.accessibilityLabel).startsWith("Edit glucose reading"));
  const text = (value: string) => renderer.root.findAllByType(Text).some((node) => node.props.children === value);
  beforeEach(async () => {
    await AsyncStorage.clear();
    await act(async () => { renderer = create(<GlucoseProvider><HistoryScreen /></GlucoseProvider>); });
  });
  afterEach(() => act(() => renderer.unmount()));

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
});
