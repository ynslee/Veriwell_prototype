import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Alert, TextInput } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { GlucoseTestProvider } from "../../../test-utils/GlucoseTestProvider";
import { GlucoseDetailsScreen } from "./GlucoseDetailsScreen";
import { useGlucose } from "../hooks/GlucoseProvider";
import type { GlucoseMeasurement } from "../types";

const mockBack = jest.fn();
const mockNavigation = { isFocused: () => true, addListener: jest.fn(() => jest.fn()) };
jest.mock("expo-router", () => ({ useRouter: () => ({ back: mockBack }), useNavigation: () => mockNavigation }));
jest.mock("../../../components/ScreenContainer", () => ({ ScreenContainer: ({ children }: { children: React.ReactNode }) => children }));
const reading: GlucoseMeasurement = {
  id: "review-reading", value: 115, unit: "mg/dL", context: "fasting", source: "manual",
  measuredAt: "2025-01-01T10:00:00.000Z", createdAt: "2025-01-01T10:00:00.000Z", updatedAt: "2025-01-01T10:00:00.000Z",
  note: "Original note", tags: ["Morning"]
};
let renderer: ReactTestRenderer;
let state: ReturnType<typeof useGlucose>;
function Probe() { const current = useGlucose(); useEffect(() => { state = current; }); return null; }
async function mount(record = reading) {
  await act(async () => { renderer = create(<GlucoseTestProvider initialMeasurements={[record]}><Probe /><GlucoseDetailsScreen measurementId={record.id} /></GlucoseTestProvider>); });
}
function button(label: string) { return renderer.root.findAll(node => node.props.accessibilityLabel === label && (typeof node.props.onPress === "function" || node.props.disabled === true))[0]; }
function input(label: string) { return renderer.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === label)!; }
beforeEach(async () => { await AsyncStorage.clear(); mockBack.mockClear(); });
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("opens in read-only review and unlocks the same form only after Edit", async () => {
  await mount();
  expect(input("Blood glucose value").props.editable).toBe(false);
  expect(input("Blood glucose value").props.autoFocus).toBe(false);
  expect(input("Blood glucose value").props.onChangeText).toBeUndefined();
  expect(input("Measurement date").props.editable).toBe(false);
  expect(input("Measurement time").props.editable).toBe(false);
  expect(button("Glucose unit").props.disabled).toBe(true);
  expect(button("Fasting").props.disabled).toBe(true);
  expect(button("Open measurement calendar").props.disabled).toBe(true);
  expect(button("See more tags")).toBeUndefined();
  expect(button("Save glucose changes")).toBeUndefined();
  act(() => button("Toggle glucose notes").props.onPress());
  expect(input("Glucose notes").props.editable).toBe(false);
  expect(input("Glucose notes").props.value).toBe("Original note");
  act(() => button("Edit glucose measurement").props.onPress());
  expect(input("Blood glucose value").props.editable).toBe(true);
  expect(button("Glucose unit").props.disabled).toBe(false);
  expect(input("Measurement date").props.editable).toBe(true);
  act(() => input("Glucose notes").props.onChangeText("Updated note"));
  await act(async () => { await button("Save glucose changes").props.onPress(); });
  expect(state.measurements[0].note).toBe("Updated note");
  expect(mockBack).toHaveBeenCalledTimes(1);
});

it("can close a review without changing the saved reading", async () => {
  await mount();
  const before = JSON.stringify(state.measurements[0]);
  act(() => button("Close glucose reading").props.onPress());
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(state.measurements[0])).toBe(before);
});

it("requires confirmation before deleting from the review", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await mount();
  act(() => button("Delete reading").props.onPress());
  expect(state.measurements).toHaveLength(1);
  const actions = alert.mock.calls[0][2]!;
  expect(actions.some(action => action.style === "cancel")).toBe(true);
  act(() => actions.find(action => action.style === "destructive")!.onPress!());
  expect(state.measurements).toHaveLength(0);
  expect(mockBack).toHaveBeenCalledTimes(1);
});

it("keeps device readings read-only", async () => {
  await mount({ ...reading, source: "device" });
  expect(button("Edit glucose measurement")).toBeUndefined();
  expect(button("Delete reading")).toBeUndefined();
  expect(button("Close glucose reading")).toBeDefined();
});
