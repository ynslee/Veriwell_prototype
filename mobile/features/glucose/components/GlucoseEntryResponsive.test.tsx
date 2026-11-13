import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Dimensions, Modal, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "../../../components/ScreenContainer";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { GlucoseTestProvider } from "../../../test-utils/GlucoseTestProvider";
import { glucoseTestMeasurements } from "../../../test-utils/glucoseFixtures";
import { AddGlucoseScreen } from "./AddGlucoseScreen";
import { GlucoseDetailsScreen } from "./GlucoseDetailsScreen";
import { GlucoseTargetScreen } from "./GlucoseTargetScreen";
import { GlucoseTagPicker } from "./GlucoseTagPicker";

const mockReplace = jest.fn();
const mockNavigation = { isFocused: () => true, addListener: jest.fn(() => jest.fn()) };
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, back: jest.fn() }),
  useNavigation: () => mockNavigation
}));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

describe("glucose entry and tag dialog responsiveness", () => {
  let renderer: ReactTestRenderer;
  let initialWindow: ReturnType<typeof Dimensions.get>;
  beforeEach(async () => {
    initialWindow = Dimensions.get("window");
    await AsyncStorage.clear();
  });
  afterEach(() => act(() => { renderer?.unmount(); Dimensions.set({ window: initialWindow }); }));
  const input = (label: string) => renderer.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === label)!;
  const button = (label: string) => renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function");

  it("retains entry drafts and the open unit menu through folding, short windows and larger text", async () => {
    await act(async () => { renderer = create(<GlucoseTestProvider><AddGlucoseScreen /></GlucoseTestProvider>); });
    act(() => {
      input("Blood glucose value").props.onChangeText("6.4");
      button("Glucose unit").props.onPress();
    });
    const original = input("Blood glucose value");
    for (const width of [320, 360, 412, 600, 840, 1024, 320]) {
      act(() => Dimensions.set({ window: { ...initialWindow, width, height: 320, fontScale: 2 } }));
      expect(input("Blood glucose value")).toBe(original);
      expect(original.props.value).toBe("6.4");
      expect(StyleSheet.flatten(original.props.style)).toMatchObject({ fontSize: 18, lineHeight: 24 });
      expect(original.props.allowFontScaling).toBe(true);
      expect(original.props.maxFontSizeMultiplier).toBe(2);
      const menu = renderer.root.findAllByType(View).find((node) => node.props.accessibilityRole === "menu")!;
      expect(menu.props.className).toContain("top-full");
    }
    expect(renderer.root.findByType(ScreenContainer).props.maxWidth).toBe("form");
    act(() => button("Use mg/dL for glucose").props.onPress());
    expect(input("Blood glucose value").props.value).toBe("6.4");
    expect(input("Blood glucose value").props.inputMode).toBe("numeric");
    expect(button("Glucose unit").props.accessibilityState.expanded).toBe(false);
  });

  it("keeps the editable reading at 72dp with native font scaling and a growing line box", async () => {
    const reading = glucoseTestMeasurements[0];
    await act(async () => { renderer = create(<GlucoseTestProvider><GlucoseDetailsScreen measurementId={reading.id} /></GlucoseTestProvider>); });
    act(() => button("Edit glucose measurement").props.onPress());
    const value = input("Blood glucose value").props.value;
    for (const fontScale of [1, 2, 1]) {
      act(() => Dimensions.set({ window: { ...initialWindow, width: 320, height: 320, fontScale } }));
      const readingInput = input("Blood glucose value");
      expect(StyleSheet.flatten(readingInput.props.style)).toMatchObject({ fontSize: 72, lineHeight: 88, fontWeight: "800" });
      expect(readingInput.props.allowFontScaling).toBe(true);
      expect(readingInput.props.maxFontSizeMultiplier).toBe(2);
      expect(readingInput.props.value).toBe(value);
    }
    expect(renderer.root.findByType(ScreenContainer).props.maxWidth).toBe("form");
  });

  it("preserves target validation and saving after resizing", async () => {
    await act(async () => { renderer = create(<GlucoseTestProvider><GlucoseTargetScreen /></GlucoseTestProvider>); });
    act(() => {
      input("Lower glucose target").props.onChangeText("invalid");
      Dimensions.set({ window: { ...initialWindow, width: 320, height: 320, fontScale: 2 } });
    });
    const save = () => renderer.root.findAllByType(PrimaryButton).find((node) => node.props.label === "Save target")!;
    await act(async () => { await save().props.onPress(); });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(renderer.root.findAllByType(Text).some((node) => node.props.children === "Enter positive numbers, with the lower target below the upper target.")).toBe(true);
    act(() => { input("Lower glucose target").props.onChangeText("4.0"); input("Upper glucose target").props.onChangeText("10.0"); });
    await act(async () => { await save().props.onPress(); });
    expect(mockReplace).toHaveBeenCalledWith("/settings");
  });

  it("keeps rename confirmations inside the scrollable dialog and preserves back/cancel behavior", () => {
    const onClose = jest.fn();
    const onRename = jest.fn(() => ({ id: "one", name: "Renamed tag" }));
    act(() => { renderer = create(<GlucoseTagPicker
      availableTags={[{ id: "one", name: "A long glucose tag", usageCount: 2, recentUsageCount: 1 }]}
      selectedTags={[]} onCreate={jest.fn()} onRename={onRename} onDelete={jest.fn()} onApply={jest.fn()} onClose={onClose}
    />); });
    act(() => button("Edit tag A long glucose tag").props.onPress());
    act(() => input("Edit tag name").props.onChangeText("Renamed tag"));
    act(() => button("Review tag changes").props.onPress());
    act(() => Dimensions.set({ window: { ...initialWindow, width: 320, height: 240, fontScale: 2 } }));
    const scroll = renderer.root.findAllByType(ScrollView).find((node) => node.props.testID === "glucose-tag-dialog-scroll")!;
    const card = renderer.root.findAllByType(View).find((node) => node.props.accessibilityViewIsModal)!;
    expect(StyleSheet.flatten(card.props.style).maxHeight).toBe("85%");
    expect(card.findAllByType(ScrollView)).toContain(scroll);
    expect(scroll.findAll((node) => node.props.accessibilityLabel === "Continue tag rename").length).toBeGreaterThan(0);
    expect(scroll.props.keyboardShouldPersistTaps).toBe("handled");
    expect(onRename).not.toHaveBeenCalled();
    act(() => renderer.root.findByType(Modal).props.onRequestClose());
    expect(input("Edit tag name").props.value).toBe("Renamed tag");
    act(() => renderer.root.findByType(Modal).props.onRequestClose());
    expect(button("Apply glucose tags")).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();
    act(() => renderer.root.findByType(Modal).props.onRequestClose());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
