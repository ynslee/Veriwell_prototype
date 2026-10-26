import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Dimensions, StyleSheet, Text, TextInput, View } from "react-native";
import type { ReactNode } from "react";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { MedicationProvider, useMedication } from "../hooks/MedicationProvider";
import { AddMedicationScreen } from "./AddMedicationScreen";
import { EditMedicationScreen } from "./EditMedicationScreen";
import { LogMedicationScreen } from "./LogMedicationScreen";
import { MedicationDetailsScreen } from "./MedicationDetailsScreen";
import { MedicationScheduleScreen } from "./MedicationScheduleScreen";
import { MedicationSummaryScreen } from "./MedicationSummaryScreen";
import { MedicationsScreen } from "./MedicationsScreen";
import { ReminderSettingsScreen } from "./ReminderSettingsScreen";
import { SearchMedicationScreen } from "./SearchMedicationScreen";
import { TodayMedicationRow } from "./MedicationRows";
import { FormField } from "./MedicationForm";
import { TimePreferencesContext } from "../../../providers/TimePreferencesProvider";
import type { TimeFormat } from "../../../utils/time";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack }),
  useLocalSearchParams: () => mockParams
}));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../../../components/icons/AppIcon", () => ({ __esModule: true, default: () => null }));

describe("medication responsive migration", () => {
  let renderer: ReactTestRenderer;
  let initialWindow: ReturnType<typeof Dimensions.get>;
  let medication: ReturnType<typeof useMedication>;
  function Probe() { medication = useMedication(); return null; }
  beforeEach(() => { mockParams = {}; initialWindow = Dimensions.get("window"); });
  afterEach(() => act(() => { renderer?.unmount(); Dimensions.set({ window: initialWindow }); }));
  const mount = (screen: ReactNode) => act(() => { renderer = create(<MedicationProvider><Probe />{screen}</MedicationProvider>); });
  const input = (label: string) => renderer.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === label)!;
  const button = (label: string) => renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function");
  const press = (label: string) => act(() => button(label).props.onPress());
  const primary = (label: string) => act(() => renderer.root.findAllByType(PrimaryButton).find((node) => node.props.label === label)!.props.onPress());
  function resizeAll(check: () => void) {
    for (const width of [320, 360, 412, 600, 840, 1024, 320]) {
      act(() => Dimensions.set({ window: { ...initialWindow, width, height: 320, fontScale: 2 } }));
      check();
    }
  }

  it("preserves the selected dose page during resizing and keeps dose-specific routes", () => {
    mount(<MedicationsScreen />);
    press("Show medication page 2");
    const rows = renderer.root.findAllByType(TodayMedicationRow);
    resizeAll(() => {
      expect(button("Show medication page 2").props.accessibilityState.selected).toBe(true);
      expect(renderer.root.findAllByType(TodayMedicationRow)).toEqual(rows);
    });
    press("Log Metformin 500mg");
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/medications/log/[id]", params: { id: "metformin", doseId: "metformin-evening" } });
    press("Show medication page 1");
    press("Open Insulin");
    expect(mockPush).toHaveBeenCalledWith("/medications/insulin");
  });

  it("keeps search edits, deletion, selection and manual creation", () => {
    mount(<SearchMedicationScreen />);
    press("Edit Metformin");
    act(() => input("Medication name").props.onChangeText("Metformin custom"));
    const original = input("Medication name");
    resizeAll(() => expect(input("Medication name")).toBe(original));
    primary("Save");
    press("Choose Metformin custom");
    expect(mockReplace).toHaveBeenCalledWith("/medications/add?medicationName=Metformin%20custom");
    press("Delete Metformin custom");
    expect(renderer.root.findAll((node) => node.props.accessibilityLabel === "Choose Metformin custom")).toHaveLength(0);
    act(() => input("Search medication").props.onChangeText("Unique new name"));
    primary('Add "Unique new name" manually');
    expect(mockReplace).toHaveBeenCalledWith("/medications/add?medicationName=Unique%20new%20name");
  });

  it("preserves Add drafts, choices, reminders and the next route across resizing", () => {
    mockParams = { medicationName: "Custom medication" };
    mount(<AddMedicationScreen />);
    act(() => {
      input("Strength Amount *").props.onChangeText("250");
      input("Instructions / Notes").props.onChangeText("A long note that must remain intact.");
    });
    press("Capsule"); press("mcg"); press("Enable reminders for this medication");
    resizeAll(() => {
      expect(input("Strength Amount *").props.value).toBe("250");
      expect(input("Instructions / Notes").props.value).toBe("A long note that must remain intact.");
      expect(button("Capsule").props.accessibilityState.selected).toBe(true);
      expect(button("Enable reminders for this medication").props.accessibilityState.checked).toBe(false);
    });
    expect(StyleSheet.flatten(input("Strength Amount *").props.style)).toMatchObject({ fontSize: 15, lineHeight: 22, fontWeight: "700" });
    expect(input("Strength Amount *").props.allowFontScaling).toBe(true);
    expect(input("Strength Amount *").props.maxFontSizeMultiplier).toBe(2);
    expect(renderer.root.findByType(ScreenContainer).props.maxWidth).toBe("form");
    primary("Next");
    expect(mockPush).toHaveBeenCalledWith("/medications/schedule?mode=add&name=Custom%20medication&type=Capsule&strength=250&unit=mcg");
  });

  it("retains Edit fields and its existing schedule navigation", () => {
    mockParams = { id: "metformin" };
    mount(<EditMedicationScreen />);
    act(() => input("Medication Name *").props.onChangeText("Edited name"));
    resizeAll(() => expect(input("Medication Name *").props.value).toBe("Edited name"));
    expect(input("Medication Type *").props.editable).toBe(false);
    primary("Next");
    expect(mockPush).toHaveBeenCalledWith("/medications/schedule?mode=edit&id=metformin");
  });

  it("retains added schedule slots, edited times and frequency when resizing", () => {
    mockParams = { name: "Custom medication", strength: "250", unit: "mg" };
    mount(<MedicationScheduleScreen />);
    press("Once weekly");
    primary("Add Another Time slot");
    const times = () => renderer.root.findAllByType(TextInput).filter((node) => node.props.accessibilityLabel === "Time *");
    act(() => times()[0].props.onChangeText("10:30"));
    resizeAll(() => {
      expect(times()).toHaveLength(3);
      expect(times()[0].props.value).toBe("10:30");
      expect(button("Once weekly").props.accessibilityState.selected).toBe(true);
    });
    primary("Next");
    expect(mockPush).toHaveBeenCalledWith("/medications/summary?mode=add&id=&name=Custom%20medication&frequency=Once%20weekly");
  });

  it("keeps summary numeric typography and reminder navigation", () => {
    mockParams = { id: "metformin" };
    mount(<MedicationSummaryScreen />);
    const value = renderer.root.findAllByType(Text).find((node) => node.props.children === "3 pills")!;
    expect(StyleSheet.flatten(value.props.style)).toMatchObject({ fontSize: 15, lineHeight: 22, fontWeight: "900" });
    primary("Save & Continue");
    expect(mockPush).toHaveBeenCalledWith("/medications/reminders?id=metformin&name=Metformin%20500mg");
  });

  it("keeps detail numeric typography and log/edit destinations", () => {
    mockParams = { id: "metformin" };
    mount(<MedicationDetailsScreen />);
    const value = renderer.root.findAllByType(Text).find((node) => node.props.children === "3 pills")!;
    expect(StyleSheet.flatten(value.props.style)).toMatchObject({ fontSize: 20, lineHeight: 28, fontWeight: "900" });
    primary("Edit");
    expect(mockPush).toHaveBeenCalledWith("/medications/metformin/edit");
    primary("Log Medication");
    expect(mockPush).toHaveBeenCalledWith("/medications/log/metformin");
  });

  it("retains logging drafts and marks only the specified dose on Log", () => {
    mockParams = { id: "metformin", doseId: "metformin-evening" };
    mount(<LogMedicationScreen />);
    act(() => { input("Actual Time Taken").props.onChangeText("20:15"); input("Instructions / Notes").props.onChangeText("Saved draft"); });
    resizeAll(() => {
      expect(input("Actual Time Taken").props.value).toBe("20:15");
      expect(input("Instructions / Notes").props.value).toBe("Saved draft");
    });
    expect(medication.todayDoses.find((dose) => dose.id === "metformin-evening")?.status).toBe("scheduled");
    primary("Log");
    expect(medication.todayDoses.find((dose) => dose.id === "metformin-evening")?.status).toBe("taken");
    expect(mockReplace).toHaveBeenCalledWith("/medications");
  });

  it("keeps reminder toggles and save/back callbacks across resizing", () => {
    mockParams = { id: "metformin" };
    mount(<ReminderSettingsScreen />);
    press("Enable reminders"); press("Quick Actions");
    resizeAll(() => {
      expect(button("Enable reminders").props.accessibilityState.checked).toBe(false);
      expect(button("Quick Actions").props.accessibilityState.checked).toBe(false);
    });
    primary("Save");
    expect(mockReplace).toHaveBeenCalledWith("/medications");
    primary("Back");
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it("applies the format to medication displays, read-only times and editable clocks", () => {
    mockParams = { id: "metformin", doseId: "metformin-evening" };
    const screen = (format: TimeFormat) => <TimePreferencesContext.Provider value={{ timeFormat: format, setTimeFormat: jest.fn(), error: null }}>
      <MedicationProvider><LogMedicationScreen /></MedicationProvider>
    </TimePreferencesContext.Provider>;
    act(() => { renderer = create(screen("12h")); });
    expect(input("Scheduled Time").props.value).toBe("08:00");
    expect(button("Scheduled Time AM/PM").props.disabled).toBe(true);
    expect(input("Actual Time Taken").props.value).toBe("09:24");
    const timeField = renderer.root.findAllByType(FormField).find((field) => field.props.label === "Actual Time Taken")!;
    const inputBorder = timeField.findAllByType(View).find((view) => view.props.className?.includes("border-border"))!;
    expect(inputBorder.findAllByType(TextInput)).toContain(input("Actual Time Taken"));
    expect(inputBorder.findAll((node) => node === button("Open Actual Time Taken clock"))).toHaveLength(1);
    press("Open Actual Time Taken clock");
    expect(button("PM").props.accessibilityState.checked).toBe(true);
    press("Hour 8"); press("Confirm time");
    expect(input("Actual Time Taken").props.value).toBe("08:24");
    act(() => renderer.update(screen("24h")));
    expect(input("Actual Time Taken").props.value).toBe("20:24");
    expect(input("Scheduled Time").props.value).toBe("20:00");
  });
});
