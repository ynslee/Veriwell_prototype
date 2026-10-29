import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Platform, StyleSheet, TextInput, View } from "react-native";

import { colors } from "../../../../constants/tokens";
import { GlucoseReadingSection } from "./GlucoseReadingSection";

const mockUnsubscribe = jest.fn();
const mockNavigation = {
  isFocused: jest.fn(() => true),
  addListener: jest.fn(() => mockUnsubscribe)
};
let mockTransitionEnd: (event: { data: { closing: boolean } }) => void;
jest.mock("expo-router", () => ({
  useNavigation: () => mockNavigation
}));
jest.mock("../GlucoseUnitDropdown", () => ({ GlucoseUnitDropdown: () => null }));

describe("glucose reading focus", () => {
  let renderer: ReactTestRenderer;
  const onBlur = jest.fn();
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockNavigation.isFocused.mockReturnValue(true);
    mockNavigation.addListener.mockImplementation((...args: unknown[]) => {
      mockTransitionEnd = args[1] as typeof mockTransitionEnd;
      return mockUnsubscribe;
    });
    act(() => {
      renderer = create(<GlucoseReadingSection
        value="90" unit="mg/dL" equivalentText="≈ 5.0 mmol/L" fieldRef={null}
        onChangeValue={jest.fn()} onChangeUnit={jest.fn()} onBlur={onBlur}
      />);
    });
  });
  afterEach(() => {
    act(() => renderer.unmount());
    jest.useRealTimers();
  });

  it("focuses after native layout and again after the opening transition", () => {
    const focus = renderer.root.findByType(TextInput).instance.focus as jest.Mock;
    expect(Platform.OS).not.toBe("web");
    act(() => jest.runOnlyPendingTimers());
    expect(focus).toHaveBeenCalled();
    focus.mockClear();
    act(() => mockTransitionEnd({ data: { closing: false } }));
    expect(focus).toHaveBeenCalledTimes(1);
    act(() => mockTransitionEnd({ data: { closing: true } }));
    expect(focus).toHaveBeenCalledTimes(1);
    mockNavigation.isFocused.mockReturnValue(false);
    act(() => mockTransitionEnd({ data: { closing: false } }));
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("shows the blue underline only while the native input is focused", () => {
    const input = renderer.root.findByType(TextInput);
    const underline = () => renderer.root.findAllByType(View)
      .find(node => node.props.pointerEvents === "none")!;
    expect(StyleSheet.flatten(underline().props.style).borderBottomColor).toBe("transparent");
    act(() => input.props.onFocus());
    expect(StyleSheet.flatten(underline().props.style).borderBottomColor).toBe(colors.primary);
    act(() => input.props.onBlur());
    expect(StyleSheet.flatten(underline().props.style).borderBottomColor).toBe("transparent");
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});
