import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Platform, Text, TextInput } from "react-native";

import { AddGlucoseScreen } from "./AddGlucoseScreen";
// These regression tests exercise the editor after the user has chosen Edit.
import { EditableGlucoseDetails as GlucoseDetailsScreen } from "./details/EditableGlucoseDetails";
import { useGlucose } from "../hooks/GlucoseProvider";
import { GlucoseTestProvider as GlucoseProvider } from "../../../test-utils/GlucoseTestProvider";
import type { GlucoseMeasurement } from "../types";
import { TimePreferencesContext } from "../../../providers/TimePreferencesProvider";

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockNavigation = { isFocused: () => true, addListener: jest.fn(() => jest.fn()) };
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, back: mockBack }),
  useNavigation: () => mockNavigation
}));
jest.mock("../../../components/ScreenContainer", () => ({
  ScreenContainer: ({ children }: { children: React.ReactNode }) => children
}));

describe("glucose forms", () => {
  let renderer: ReactTestRenderer;
  let state: ReturnType<typeof useGlucose>;
  function Probe() {
    state = useGlucose();
    return null;
  }
  beforeEach(async () => { await AsyncStorage.clear(); mockReplace.mockClear(); mockBack.mockClear(); });
  afterEach(() => { act(() => renderer?.unmount()); });

  const input = (label: string) => renderer.root.findAllByType(TextInput)
    .find((node) => node.props.accessibilityLabel === label)!;
  const button = (label: string) => renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function");

  it("saves 12-hour glucose input as the same local instant converted to UTC", async () => {
    const submit = jest.fn(async (entry) => ({ ...entry, id: "twelve-hour", createdAt: entry.measuredAt, updatedAt: entry.measuredAt }));
    await act(async () => {
      renderer = create(<TimePreferencesContext.Provider value={{ timeFormat: "12h", setTimeFormat: jest.fn(), error: null }}>
        <GlucoseProvider submitGlucoseEntry={submit}><Probe /><AddGlucoseScreen /></GlucoseProvider>
      </TimePreferencesContext.Provider>);
    });
    act(() => {
      input("Blood glucose value").props.onChangeText("6.4");
      button("Fasting").props.onPress();
      input("Measurement date").props.onChangeText("28-02-2025");
      input("Measurement time").props.onChangeText("08:15");
    });
    // Explicitly choose PM regardless of the current clock used to seed the form.
    const period = button("Measurement time AM/PM").findByType(Text).props.children;
    if (period === "AM") act(() => button("Measurement time AM/PM").props.onPress());
    await act(async () => button("Save glucose measurement").props.onPress());
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0][0].measuredAt).toBe(new Date(2025, 1, 28, 20, 15).toISOString());
  });

  it("rechecks all errors on Save without losing input or navigating, then saves after correction", async () => {
    await act(async () => {
      renderer = create(<GlucoseProvider><Probe /><AddGlucoseScreen /></GlucoseProvider>);
    });
    const count = state.measurements.length;
    const message = (text: string) => renderer.root.findAllByType(Text).some((node) => node.props.children === text);
    act(() => {
      input("Blood glucose value").props.onChangeText("6.44");
      input("Measurement date").props.onChangeText("30-02-2025");
      input("Measurement time").props.onChangeText("10:00");
    });
    await act(async () => button("Save glucose measurement").props.onPress());
    expect(message("Use no more than one decimal place for mmol/L.")).toBe(true);
    expect(message("Enter a real calendar date with a valid month and day.")).toBe(true);
    expect(message("Choose a glucose context.")).toBe(true);
    expect(input("Blood glucose value").props.value).toBe("6.44");
    expect(state.measurements).toHaveLength(count);
    expect(mockReplace).not.toHaveBeenCalled();
    act(() => {
      input("Blood glucose value").props.onChangeText("6,4");
      button("Fasting").props.onPress();
    });
    await act(async () => button("Save glucose measurement").props.onPress());
    expect(message("Use no more than one decimal place for mmol/L.")).toBe(false);
    expect(message("Enter a real calendar date with a valid month and day.")).toBe(true);
    expect(state.measurements).toHaveLength(count);
    expect(mockReplace).not.toHaveBeenCalled();
    act(() => input("Measurement date").props.onChangeText("28-02-2025"));
    await act(async () => button("Save glucose measurement").props.onPress());
    expect(state.measurements).toHaveLength(count + 1);
    expect(mockReplace).toHaveBeenCalledWith("/today");
  });

  it("submits through the configured service and stores the server identity", async () => {
    const submitGlucoseEntry = jest.fn(async (entry) => ({
      ...entry,
      id: "c124bca0-59fd-4685-8a78-99fd8dd3f100",
      createdAt: "2026-10-16T05:35:00Z",
      updatedAt: "2026-10-16T05:35:00Z"
    }));
    await act(async () => {
      renderer = create(<GlucoseProvider submitGlucoseEntry={submitGlucoseEntry}><Probe /><AddGlucoseScreen /></GlucoseProvider>);
    });
    act(() => {
      input("Blood glucose value").props.onChangeText("6.4");
      button("Fasting").props.onPress();
    });

    await act(async () => button("Save glucose measurement").props.onPress());

    expect(submitGlucoseEntry).toHaveBeenCalledTimes(1);
    expect(submitGlucoseEntry.mock.calls[0]?.[0]).toMatchObject({ value: 6.4, unit: "mmol/L", context: "fasting", source: "manual" });
    expect(state.measurements.find(({ id }) => id === "c124bca0-59fd-4685-8a78-99fd8dd3f100")).toMatchObject({ id: "c124bca0-59fd-4685-8a78-99fd8dd3f100", createdAt: "2026-10-16T05:35:00Z" });
    expect(mockReplace).toHaveBeenCalledWith("/today");
  });

  it("keeps the form open and does not add a local record when the API fails", async () => {
    const submitGlucoseEntry = jest.fn().mockRejectedValue(new Error("Could not reach the VeriWell API."));
    await act(async () => {
      renderer = create(<GlucoseProvider submitGlucoseEntry={submitGlucoseEntry}><Probe /><AddGlucoseScreen /></GlucoseProvider>);
    });
    const initialCount = state.measurements.length;
    act(() => {
      input("Blood glucose value").props.onChangeText("6.4");
      button("Fasting").props.onPress();
    });

    await act(async () => button("Save glucose measurement").props.onPress());

    expect(state.measurements).toHaveLength(initialCount);
    expect(submitGlucoseEntry).toHaveBeenCalledTimes(1);
    expect(renderer.root.findAllByType(Text).some((node) => node.props.children === "Could not reach the VeriWell API.")).toBe(true);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("shows TanStack pending state and suppresses duplicate taps until the write completes", async () => {
    let complete!: () => void;
    const submitGlucoseEntry = jest.fn((entry) => new Promise<GlucoseMeasurement>((resolve) => {
      complete = () => resolve({ ...entry, id: "saved-once", createdAt: "2026-10-16T05:35:00Z", updatedAt: "2026-10-16T05:35:00Z" });
    }));
    await act(async () => {
      renderer = create(<GlucoseProvider submitGlucoseEntry={submitGlucoseEntry}><Probe /><AddGlucoseScreen /></GlucoseProvider>);
    });
    act(() => {
      input("Blood glucose value").props.onChangeText("6.4");
      button("Fasting").props.onPress();
    });
    const count = state.measurements.length;
    let firstSave!: Promise<void>;
    await act(async () => {
      firstSave = button("Save glucose measurement").props.onPress();
      void button("Save glucose measurement").props.onPress();
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    expect(submitGlucoseEntry).toHaveBeenCalledTimes(1);
    expect(button("Save glucose measurement").props.disabled).toBe(true);
    expect(state.measurements).toHaveLength(count);
    await act(async () => { complete(); await firstSave; });
    expect(state.measurements).toHaveLength(count + 1);
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it("does not navigate from a form that unmounted while its write was pending", async () => {
    let complete!: () => void;
    const submitGlucoseEntry = jest.fn((entry) => new Promise<GlucoseMeasurement>(resolve => {
      complete = () => resolve({ ...entry, id: "saved-late", createdAt: "2026-10-16T05:35:00Z", updatedAt: "2026-10-16T05:35:00Z" });
    }));
    await act(async () => {
      renderer = create(<GlucoseProvider submitGlucoseEntry={submitGlucoseEntry}><Probe /><AddGlucoseScreen /></GlucoseProvider>);
    });
    act(() => {
      input("Blood glucose value").props.onChangeText("6.4");
      button("Fasting").props.onPress();
    });
    let pending!: Promise<void>;
    await act(async () => { pending = button("Save glucose measurement").props.onPress(); });
    await act(async () => renderer.unmount());
    await act(async () => { complete(); await pending; });
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("shows errors on blur and blocks decimal mg/dL until corrected", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /><AddGlucoseScreen /></GlucoseProvider>); });
    act(() => button("Glucose unit").props.onPress());
    act(() => button("Use mg/dL for glucose").props.onPress());
    act(() => input("Blood glucose value").props.onChangeText("115.5"));
    act(() => input("Blood glucose value").props.onBlur());
    expect(renderer.root.findAllByType(Text).some((node) => node.props.children === "Use only number for mg/dL")).toBe(true);
    act(() => {
      input("Measurement date").props.onChangeText("01-01-2025");
      button("Fasting").props.onPress();
    });
    await act(async () => button("Save glucose measurement").props.onPress());
    expect(mockReplace).not.toHaveBeenCalled();
    act(() => input("Blood glucose value").props.onChangeText("115"));
    await act(async () => button("Save glucose measurement").props.onPress());
    expect(mockReplace).toHaveBeenCalledWith("/today");
    expect(state.measurements.some((record) => record.value === 115 && record.unit === "mg/dL" && record.context === "fasting")).toBe(true);
  });

  it("keeps the entered Add value unchanged when switching units", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /><AddGlucoseScreen /></GlucoseProvider>); });
    act(() => input("Blood glucose value").props.onChangeText("6.4"));
    act(() => button("Glucose unit").props.onPress());
    act(() => button("Use mg/dL for glucose").props.onPress());
    expect(input("Blood glucose value").props.value).toBe("6.4");
    act(() => button("Glucose unit").props.onPress());
    act(() => button("Use mmol/L for glucose").props.onPress());
    expect(input("Blood glucose value").props.value).toBe("6.4");
  });

  it("requires an explicit context, then saves notes and manual provenance", async () => {
    await act(async () => {
      renderer = create(<GlucoseProvider><Probe /><AddGlucoseScreen /></GlucoseProvider>);
    });
    act(() => input("Blood glucose value").props.onChangeText("6,4"));
    await act(async () => button("Save glucose measurement").props.onPress());
    expect(renderer.root.findAllByType(Text).some((node) => node.props.children === "Choose a glucose context.")).toBe(true);
    expect(mockReplace).not.toHaveBeenCalled();
    const tag = renderer.root.find((node) => typeof node.props.onPress === "function" &&
      node.findAllByType(Text).some((text) => text.props.children === "After meal")
    )!;
    act(() => {
      tag.props.onPress();
      button("Toggle glucose notes").props.onPress();
    });
    act(() => {
      const notes = input("Glucose notes");
      expect(notes.props.maxLength).toBe(128);
      notes.props.onChangeText("  Walked after lunch  ");
      button("Tag Stressed").props.onPress();
    });
    await act(async () => button("Save glucose measurement").props.onPress());
    const saved = state.measurements.find((record) => record.note === "Walked after lunch")!;
    expect(saved).toMatchObject({ value: 6.4, unit: "mmol/L", context: "after_meal", source: "manual", tags: ["Stressed"] });
    expect(saved.createdAt).toBe(saved.updatedAt);
    expect(mockReplace).toHaveBeenCalledWith("/today");
  });

  it.each(["mg/dL", "mmol/L"] as const)("validates Edit fields on blur and Save in %s", async (unit) => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    await act(async () => { state.setPreferredUnit(unit); });
    let id = "";
    act(() => {
      id = state.addMeasurement({ value: 115, unit: "mg/dL", context: "fasting", measuredAt: new Date(2025, 0, 1, 10).toISOString(), source: "manual" }).id;
    });
    const original = state.measurements.find((record) => record.id === id);
    await act(async () => { renderer.update(<GlucoseProvider><Probe /><GlucoseDetailsScreen measurementId={id} /></GlucoseProvider>); });
    const message = (text: string) => renderer.root.findAllByType(Text).some((node) => node.props.children === text);
    expect(message(`${unit} value needs to be greater than 0`)).toBe(false);
    act(() => input("Blood glucose value").props.onChangeText("0"));
    act(() => input("Blood glucose value").props.onBlur());
    expect(message(`${unit} value needs to be greater than 0`)).toBe(true);
    act(() => input("Blood glucose value").props.onChangeText("6@"));
    expect(message(unit === "mg/dL" ? "Use only number for mg/dL" : "Use only number or . for mmol/L")).toBe(true);
    act(() => input("Blood glucose value").props.onChangeText("6."));
    expect(message(unit === "mg/dL" ? "Use only number for mg/dL" : "Not a valid format")).toBe(true);
    act(() => {
      input("Blood glucose value").props.onChangeText("6.44");
      input("Measurement date").props.onChangeText("2025-01-01");
      input("Measurement time").props.onChangeText("25:00");
    });
    act(() => button("Save glucose changes").props.onPress());
    expect(message(unit === "mg/dL" ? "Use only number for mg/dL" : "Use no more than one decimal place for mmol/L.")).toBe(true);
    expect(message("Enter the date as DD-MM-YYYY (day-month-year).")).toBe(true);
    expect(message("Enter a valid time with hours and minutes.")).toBe(true);
    expect(input("Blood glucose value").props.value).toBe("6.44");
    expect(state.measurements.find((record) => record.id === id)).toBe(original);
    expect(mockBack).not.toHaveBeenCalled();
    act(() => {
      input("Blood glucose value").props.onChangeText(unit === "mg/dL" ? "120" : "6,4");
      input("Measurement date").props.onChangeText("30-02-2025");
      input("Measurement time").props.onChangeText("10:00");
    });
    expect(message("Enter a real calendar date with a valid month and day.")).toBe(true);
    act(() => button("Save glucose changes").props.onPress());
    expect(mockBack).not.toHaveBeenCalled();
    act(() => input("Measurement date").props.onChangeText("02-01-2025"));
    act(() => button("Save glucose changes").props.onPress());
    expect(state.measurements.find((record) => record.id === id)).toMatchObject({ value: unit === "mg/dL" ? 120 : 6.4, unit, measuredAt: new Date(2025, 0, 2, 10).toISOString() });
    expect(mockBack).toHaveBeenCalled();
  });

  it("changes and saves an Edit unit without changing preferences or other readings", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    let id = "";
    act(() => {
      id = state.addMeasurement({ value: 6, unit: "mmol/L", context: "fasting", measuredAt: new Date(Date.now() - 60_000).toISOString(), source: "manual" }).id;
    });
    const others = state.measurements.filter((record) => record.id !== id);
    await act(async () => { renderer.update(<GlucoseProvider><Probe /><GlucoseDetailsScreen measurementId={id} /></GlucoseProvider>); });
    act(() => button("Glucose unit").props.onPress());
    act(() => button("Use mg/dL for glucose").props.onPress());
    expect(input("Blood glucose value").props.value).toBe("6.0");
    expect(button("Glucose unit").props.accessibilityValue.text).toBe("mg/dL");
    expect(button("Glucose unit").props.accessibilityState.expanded).toBe(false);
    expect(state.preferredUnit).toBe("mmol/L");
    act(() => input("Blood glucose value").props.onChangeText("6"));
    act(() => button("Save glucose changes").props.onPress());
    expect(state.measurements.find((record) => record.id === id)).toMatchObject({ value: 6, unit: "mg/dL" });
    expect(state.measurements.filter((record) => record.id !== id)).toEqual(others);
    expect(state.preferredUnit).toBe("mmol/L");
  });

  it("keeps the Edit value unchanged across unit switches and discards changes", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    let id = "";
    act(() => {
      id = state.addMeasurement({ value: 6.4, unit: "mmol/L", context: "fasting", measuredAt: new Date(Date.now() - 60_000).toISOString(), source: "manual" }).id;
    });
    const original = state.measurements.find((record) => record.id === id);
    await act(async () => { renderer.update(<GlucoseProvider><Probe /><GlucoseDetailsScreen measurementId={id} /></GlucoseProvider>); });
    act(() => button("Glucose unit").props.onPress());
    act(() => button("Use mg/dL for glucose").props.onPress());
    expect(input("Blood glucose value").props.value).toBe("6.4");
    act(() => button("Glucose unit").props.onPress());
    act(() => button("Use mmol/L for glucose").props.onPress());
    expect(input("Blood glucose value").props.value).toBe("6.4");
    act(() => button("Glucose unit").props.onPress());
    act(() => button("Use mg/dL for glucose").props.onPress());
    act(() => button("Discard glucose changes").props.onPress());
    expect(state.measurements.find((record) => record.id === id)).toEqual(original);
    expect(state.preferredUnit).toBe("mmol/L");
    expect(mockBack).toHaveBeenCalled();
  });

  it("saves the selected Edit unit even when its numeric input matches the initial input", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    await act(async () => { state.setPreferredUnit("mg/dL"); });
    let id = "";
    act(() => {
      id = state.addMeasurement({ value: 6, unit: "mg/dL", context: "fasting", measuredAt: new Date(Date.now() - 60_000).toISOString(), source: "manual" }).id;
    });
    await act(async () => { renderer.update(<GlucoseProvider><Probe /><GlucoseDetailsScreen measurementId={id} /></GlucoseProvider>); });
    act(() => button("Glucose unit").props.onPress());
    act(() => button("Use mmol/L for glucose").props.onPress());
    act(() => input("Blood glucose value").props.onChangeText("6"));
    act(() => button("Save glucose changes").props.onPress());
    expect(state.measurements.find((record) => record.id === id)).toMatchObject({ value: 6, unit: "mmol/L" });
    expect(state.preferredUnit).toBe("mg/dL");
  });

  // Skipped while the editable trend UI is intentionally disabled in EditableGlucoseDetails.
  it.skip("preserves precision and timestamps when editing notes, context, trend, and tags", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    let id = "";
    const measuredAt = new Date(Date.now() - 86_400_000 + 123).toISOString();
    act(() => {
      id = state.addMeasurement({ value: 6.234, unit: "mmol/L", context: "fasting", measuredAt, source: "manual" }).id;
    });
    const original = state.measurements.find((record) => record.id === id)!;
    await act(async () => {
      renderer.update(<GlucoseProvider><Probe /><GlucoseDetailsScreen measurementId={id} /></GlucoseProvider>);
    });
    expect(input("Blood glucose value").props.value).toBe("6.2");
    expect(renderer.root.findAllByType(TextInput).some((node) => node.props.accessibilityLabel === "Glucose notes")).toBe(false);
    act(() => button("Toggle glucose notes").props.onPress());
    act(() => input("Glucose notes").props.onChangeText("Added context"));
    act(() => {
      button("Relatively high").props.onPress();
      button("Tag Stressed").props.onPress();
      button("After meal").props.onPress();
    });
    act(() => button("See more tags").props.onPress());
    act(() => input("Search glucose tags").props.onChangeText("medi"));
    act(() => button("Select tag Medication").props.onPress());
    act(() => button("Apply glucose tags").props.onPress());
    act(() => button("Toggle glucose notes").props.onPress());
    expect(renderer.root.findAllByType(TextInput).some((node) => node.props.accessibilityLabel === "Glucose notes")).toBe(false);
    act(() => button("Save glucose changes").props.onPress());
    expect(state.measurements.find((record) => record.id === id)).toMatchObject({
      value: original.value, measuredAt, createdAt: original.createdAt, note: "Added context", source: "manual", trend: "relatively_high", tags: ["Stressed", "Medication"], context: "after_meal"
    });
    expect(mockBack).toHaveBeenCalled();
  });
  // Skipped while the editable trend UI is intentionally disabled in EditableGlucoseDetails.
  it.skip("uses the preferred unit and preserves the original record when discarded", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    await act(async () => { state.setPreferredUnit("mg/dL"); });
    let id = "";
    act(() => {
      id = state.addMeasurement({ value: 6.234, unit: "mmol/L", context: "before_meal", measuredAt: new Date(Date.now() - 60_000).toISOString(), source: "manual", trend: "about_same", tags: ["Sick"], note: "Existing note" }).id;
    });
    const original = state.measurements.find((record) => record.id === id)!;
    await act(async () => { renderer.update(<GlucoseProvider><Probe /><GlucoseDetailsScreen measurementId={id} /></GlucoseProvider>); });
    expect(input("Blood glucose value").props.value).toBe("112");
    expect(button("Before meal").props.accessibilityState.selected).toBe(true);
    expect(button("About same").props.accessibilityState.selected).toBe(true);
    act(() => button("About same").props.onPress());
    expect(button("About same").props.accessibilityState.selected).toBe(false);
    act(() => button("Save glucose changes").props.onPress());
    expect(state.measurements.find((record) => record.id === id)).toMatchObject({ value: original.value, unit: "mmol/L", context: "before_meal", tags: ["Sick"], note: "Existing note" });
    expect(state.measurements.find((record) => record.id === id)?.trend).toBeUndefined();
    const saved = state.measurements.find((record) => record.id === id);
    act(() => {
      input("Blood glucose value").props.onChangeText("150");
      button("Tag Alcohol").props.onPress();
      button("Soaring down").props.onPress();
    });
    act(() => button("Discard glucose changes").props.onPress());
    expect(state.measurements.find((record) => record.id === id)).toBe(saved);
  });

  it("opens calendar and clock from the inputs, confirms selections, and cancels clock drafts", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    let id = "";
    act(() => { id = state.addMeasurement({ value: 6.2, unit: "mmol/L", context: "fasting", measuredAt: new Date(2025, 5, 12, 12, 30).toISOString(), source: "manual" }).id; });
    await act(async () => { renderer.update(<GlucoseProvider><Probe /><GlucoseDetailsScreen measurementId={id} /></GlucoseProvider>); });
    act(() => button("Open measurement calendar").props.onPress());
    act(() => button("Previous month").props.onPress());
    act(() => button("Choose date 14-05-2025").props.onPress());
    expect(input("Measurement date").props.value).toBe("14-05-2025");
    act(() => button("Open measurement clock").props.onPress());
    expect(renderer.root.findAll((node) => ["AM", "PM"].includes(node.props.accessibilityLabel))).toHaveLength(0);
    act(() => button("Hour 9").props.onPress());
    for (let minute = 0; minute < 60; minute += 1) {
      act(() => button(`Minute ${minute}`).props.onPress());
      expect(button("Choose minutes").findByType(Text).props.children).toBe(String(minute).padStart(2, "0"));
    }
    act(() => button("Add one minute").props.onPress());
    expect(button("Choose hours").findByType(Text).props.children).toBe("10");
    expect(button("Choose minutes").findByType(Text).props.children).toBe("00");
    act(() => button("Subtract one minute").props.onPress());
    expect(button("Choose hours").findByType(Text).props.children).toBe("09");
    expect(button("Choose minutes").findByType(Text).props.children).toBe("59");
    act(() => button("Minute 35").props.onPress());
    act(() => button("Add one minute").props.onPress());
    act(() => button("Confirm time").props.onPress());
    expect(input("Measurement time").props.value).toBe("09:36");
    act(() => button("Open measurement clock").props.onPress());
    act(() => button("Hour 6").props.onPress());
    act(() => button("Close picker").props.onPress());
    expect(input("Measurement time").props.value).toBe("09:36");
    act(() => input("Measurement time").props.onChangeText("10:15"));
    act(() => button("Save glucose changes").props.onPress());
    expect(state.measurements.find((record) => record.id === id)?.measuredAt).toBe(new Date(2025, 4, 14, 10, 15).toISOString());
  });

  it("starts Add with the preferred unit and changes only the draft unit", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    await act(async () => { state.setPreferredUnit("mg/dL"); });
    await act(async () => { renderer.update(<GlucoseProvider><Probe /><AddGlucoseScreen /></GlucoseProvider>); });
    expect(button("Glucose unit").props.accessibilityValue.text).toBe("mg/dL");
    act(() => input("Blood glucose value").props.onChangeText("126"));
    act(() => button("Glucose unit").props.onPress());
    expect(button("Use mg/dL for glucose").props.accessibilityState.selected).toBe(true);
    await act(async () => { button("Use mmol/L for glucose").props.onPress(); });
    expect(input("Blood glucose value").props.value).toBe("126");
    expect(button("Glucose unit").props.accessibilityValue.text).toBe("mmol/L");
    expect(button("Glucose unit").props.accessibilityState.expanded).toBe(false);
    expect(state.preferredUnit).toBe("mg/dL");
    act(() => button("Before meal").props.onPress());
    await act(async () => button("Save glucose measurement").props.onPress());
    expect(state.measurements.some((record) => record.value === 126 && record.unit === "mmol/L" && record.context === "before_meal")).toBe(true);
    expect(state.preferredUnit).toBe("mg/dL");
  });

  it("adds a reading with calendar/clock selections, an existing custom tag, and a folded note", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    act(() => { state.addMeasurement({ value: 6.1, unit: "mmol/L", context: "exercise", measuredAt: new Date(2025, 5, 1, 12).toISOString(), source: "manual", tags: ["Morning run"] }); });
    await act(async () => { renderer.update(<GlucoseProvider><Probe /><AddGlucoseScreen /></GlucoseProvider>); });
    expect(renderer.root.findAllByType(TextInput).some((node) => node.props.accessibilityLabel === "Glucose notes")).toBe(false);
    act(() => {
      input("Blood glucose value").props.onChangeText("6.5");
      input("Measurement date").props.onChangeText("12-06-2025");
      input("Measurement time").props.onChangeText("12:30");
      button("Exercise").props.onPress();
    });
    act(() => button("Open measurement calendar").props.onPress());
    act(() => button("Choose date 10-06-2025").props.onPress());
    expect(input("Measurement date").props.value).toBe("10-06-2025");
    act(() => button("Open measurement clock").props.onPress());
    expect(renderer.root.findAll((node) => ["AM", "PM"].includes(node.props.accessibilityLabel))).toHaveLength(0);
    act(() => button("Hour 20").props.onPress());
    expect(button("Choose minutes").props.accessibilityState.selected).toBe(true);
    act(() => button("Choose hours").props.onPress());
    expect(button("Hour 20").props.accessibilityState.selected).toBe(true);
    act(() => button("Hour 0").props.onPress());
    act(() => button("Choose hours").props.onPress());
    expect(button("Hour 0").props.accessibilityState.selected).toBe(true);
    act(() => button("Hour 8").props.onPress());
    act(() => button("Minute 15").props.onPress());
    act(() => button("Confirm time").props.onPress());
    expect(input("Measurement time").props.value).toBe("08:15");
    act(() => button("See more tags").props.onPress());
    act(() => input("Search glucose tags").props.onChangeText("  mOrN  "));
    act(() => button("Select tag Morning run").props.onPress());
    act(() => button("Apply glucose tags").props.onPress());
    act(() => button("Tag Morning run").props.onPress());
    act(() => button("Tag Morning run").props.onPress());
    act(() => button("Toggle glucose notes").props.onPress());
    act(() => input("Glucose notes").props.onChangeText("  After running  "));
    act(() => button("Toggle glucose notes").props.onPress());
    await act(async () => button("Save glucose measurement").props.onPress());
    const saved = state.measurements.find((record) => record.note === "After running");
    expect(saved).toMatchObject({ value: 6.5, context: "exercise", tags: ["Morning run"], source: "manual", measuredAt: new Date(2025, 5, 10, 8, 15).toISOString() });
  });

  it("filters tags in the popup, handles no matches, and applies only confirmed selections", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /><AddGlucoseScreen /></GlucoseProvider>); });
    const count = state.measurements.length;
    act(() => button("See more tags").props.onPress());
    act(() => input("Search glucose tags").props.onChangeText("StRe"));
    expect(button("Select tag Stressed")).toBeTruthy();
    expect(renderer.root.findAll((node) => node.props.accessibilityLabel === "Select tag Medication")).toHaveLength(0);
    act(() => button("Select tag Stressed").props.onPress());
    act(() => input("Search glucose tags").props.onChangeText("missing-tag-123"));
    expect(renderer.root.findAllByType(Text).some((node) => node.props.children === "No tags found")).toBe(true);
    act(() => button("Close tag picker").props.onPress());
    expect(button("Tag Stressed").props.accessibilityState.selected).toBe(false);
    act(() => button("See more tags").props.onPress());
    expect(input("Search glucose tags").props.value).toBe("");
    act(() => button("Select tag Medication").props.onPress());
    act(() => input("Search glucose tags").props.onChangeText("missing-tag-123"));
    act(() => button("Apply glucose tags").props.onPress());
    expect(button("Tag Medication").props.accessibilityState.selected).toBe(true);
    expect(state.measurements).toHaveLength(count);
    act(() => {
      input("Blood glucose value").props.onChangeText("6.7");
      button("Other").props.onPress();
    });
    await act(async () => button("Save glucose measurement").props.onPress());
    expect(state.measurements.find((record) => record.value === 6.7)).toMatchObject({ tags: ["Medication"], context: "other" });
  });

  it("confirms creation, retains the library after closing, and deletes unused selected tags", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /><AddGlucoseScreen /></GlucoseProvider>); });
    act(() => button("See more tags").props.onPress());
    act(() => input("Search glucose tags").props.onChangeText("Before walk"));
    act(() => button("Create glucose tag").props.onPress());
    expect(state.tags.some((tag) => tag.name === "Before walk")).toBe(false);
    act(() => button("Cancel tag action").props.onPress());
    expect(input("Search glucose tags").props.value).toBe("Before walk");
    act(() => button("Create glucose tag").props.onPress());
    await act(async () => button("Save new tag").props.onPress());
    expect(button("Select tag Before walk").props.accessibilityState.checked).toBe(true);
    act(() => button("Close tag picker").props.onPress());
    expect(state.tags.some((tag) => tag.name === "Before walk")).toBe(true);
    act(() => button("See more tags").props.onPress());
    expect(button("Select tag Before walk").props.accessibilityState.checked).toBe(false);
    act(() => button("Select tag Before walk").props.onPress());
    act(() => button("Delete tag Before walk").props.onPress());
    act(() => button("Cancel tag action").props.onPress());
    expect(state.tags.some((tag) => tag.name === "Before walk")).toBe(true);
    act(() => button("Delete tag Before walk").props.onPress());
    act(() => button("Confirm tag deletion").props.onPress());
    expect(state.tags.some((tag) => tag.name === "Before walk")).toBe(false);
    act(() => button("Apply glucose tags").props.onPress());
    expect(state.measurements.some((record) => record.tags?.includes("Before walk"))).toBe(false);
  });

  it.each(["Add", "Edit"])("rejects special characters when creating a tag from %s", async (screen) => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    const id = state.measurements[0].id;
    await act(async () => {
      renderer.update(<GlucoseProvider><Probe />{screen === "Add" ? <AddGlucoseScreen /> : <GlucoseDetailsScreen measurementId={id} />}</GlucoseProvider>);
    });
    act(() => button("See more tags").props.onPress());
    act(() => input("Search glucose tags").props.onChangeText("After walk!"));
    const count = state.tags.length;
    act(() => button("Create glucose tag").props.onPress());
    expect(renderer.root.findAllByType(Text).some((node) => node.props.children === "Special characters are not allowed")).toBe(true);
    expect(renderer.root.findAll((node) => node.props.accessibilityLabel === "Save new tag")).toHaveLength(0);
    expect(input("Search glucose tags").props.value).toBe("After walk!");
    expect(state.tags).toHaveLength(count);
    act(() => input("Search glucose tags").props.onChangeText("After walk 2"));
    expect(renderer.root.findAllByType(Text).some((node) => node.props.children === "Special characters are not allowed")).toBe(false);
    act(() => button("Create glucose tag").props.onPress());
    await act(async () => button("Save new tag").props.onPress());
    expect(state.tags.some((tag) => tag.name === "After walk 2")).toBe(true);
    expect(button("Select tag After walk 2").props.accessibilityState.checked).toBe(true);
  });

  it("warns after Save changes, renames only on Continue, and blocks deleting a used tag", async () => {
    await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
    let id = "";
    act(() => { id = state.addMeasurement({ value: 6.2, unit: "mmol/L", context: "exercise", measuredAt: new Date(Date.now() - 60000).toISOString(), source: "manual", tags: ["Before walk"] }).id; });
    const original = state.measurements.find((record) => record.id === id)!;
    await act(async () => { renderer.update(<GlucoseProvider><Probe /><AddGlucoseScreen /></GlucoseProvider>); });
    act(() => button("See more tags").props.onPress());
    act(() => button("Select tag Before walk").props.onPress());
    act(() => button("Edit tag Before walk").props.onPress());
    act(() => input("Edit tag name").props.onChangeText("Morning walk"));
    act(() => button("Review tag changes").props.onPress());
    expect(state.measurements.find((record) => record.id === id)?.tags).toEqual(["Before walk"]);
    act(() => button("Cancel tag action").props.onPress());
    expect(input("Edit tag name").props.value).toBe("Morning walk");
    act(() => button("Review tag changes").props.onPress());
    act(() => button("Continue tag rename").props.onPress());
    expect(state.measurements.find((record) => record.id === id)).toMatchObject({ tags: ["Morning walk"], value: original.value, createdAt: original.createdAt, measuredAt: original.measuredAt });
    expect(button("Select tag Morning walk").props.accessibilityState.checked).toBe(true);
    expect(state.tags.find((tag) => tag.name === "Morning walk")?.usageCount).toBe(1);
    act(() => button("Delete tag Morning walk").props.onPress());
    expect(renderer.root.findAll((node) => node.props.accessibilityLabel === "Confirm tag deletion")).toHaveLength(0);
    act(() => button("Acknowledge tag in use").props.onPress());
    act(() => button("Apply glucose tags").props.onPress());
    expect(button("Tag Morning walk").props.accessibilityState.selected).toBe(true);
  });

  it("ranks custom quick chips and picker options by saved usage without counting draft selections", async () => {
    const reading: GlucoseMeasurement = { id: "one", value: 100, unit: "mg/dL", context: "other", source: "manual", measuredAt: new Date(Date.now() - 60_000).toISOString(), createdAt: "2026-10-16T08:30:00Z", updatedAt: "2026-10-16T08:30:00Z", tags: ["Z custom", "A custom"] };
    await act(async () => {
      renderer = create(<GlucoseProvider initialMeasurements={[reading, { ...reading, id: "two", tags: ["Z custom"] }]}><Probe /><AddGlucoseScreen /></GlucoseProvider>);
    });
    const chips = () => renderer.root.findAll(node => typeof node.props.onPress === "function" && node.props.accessibilityLabel?.startsWith("Tag "));
    expect(chips().slice(0, 2).map(node => node.props.accessibilityLabel)).toEqual(["Tag Z custom", "Tag A custom"]);
    act(() => button("Tag A custom").props.onPress());
    expect(state.tags.find(tag => tag.name === "A custom")?.usageCount).toBe(1);
    expect(chips()[0].props.accessibilityLabel).toBe("Tag Z custom");
    act(() => button("See more tags").props.onPress());
    const options = renderer.root.findAll(node => typeof node.props.onPress === "function" && node.props.accessibilityLabel?.startsWith("Select tag "));
    expect(options.slice(0, 2).map(node => node.props.accessibilityLabel)).toEqual(["Select tag Z custom", "Select tag A custom"]);
  });

  it("confirms and deletes a reading on web", async () => {
    const originalPlatformDescriptor = Object.getOwnPropertyDescriptor(Platform, "OS");
    const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
    const confirmSpy = jest.fn();
    Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });
    Object.defineProperty(globalThis, "window", { configurable: true, value: { confirm: confirmSpy } });
    try {
      await act(async () => { renderer = create(<GlucoseProvider><Probe /></GlucoseProvider>); });
      const id = state.measurements[0].id;
      await act(async () => {
        renderer.update(<GlucoseProvider><Probe /><GlucoseDetailsScreen measurementId={id} /></GlucoseProvider>);
      });
      confirmSpy.mockReturnValue(false);
      act(() => button("Delete reading").props.onPress());
      expect(state.measurements.some((record) => record.id === id)).toBe(true);
      expect(mockBack).not.toHaveBeenCalled();

      confirmSpy.mockReturnValue(true);
      act(() => button("Delete reading").props.onPress());
      expect(state.measurements.some((record) => record.id === id)).toBe(false);
      expect(mockBack).toHaveBeenCalled();
    } finally {
      if (originalPlatformDescriptor) Object.defineProperty(Platform, "OS", originalPlatformDescriptor);
      else Reflect.deleteProperty(Platform, "OS");
      if (originalWindowDescriptor) Object.defineProperty(globalThis, "window", originalWindowDescriptor);
      else Reflect.deleteProperty(globalThis, "window");
    }
  });

});

