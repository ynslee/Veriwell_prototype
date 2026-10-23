import { useState } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Dimensions, StyleSheet, Text as NativeText, View } from "react-native";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { Grid } from "./Layout";
import { Text } from "./Text";

let initialWindow: ReturnType<typeof Dimensions.get>;
function resize(width: number) {
  act(() => Dimensions.set({ window: { ...initialWindow, width } }));
}
function Probe() {
  const { breakpoint, isTablet } = useBreakpoint();
  return <NativeText testID="breakpoint">{`${breakpoint}:${isTablet}`}</NativeText>;
}

describe("responsive foundation", () => {
  let renderer: ReactTestRenderer;
  beforeEach(() => { initialWindow = Dimensions.get("window"); });
  afterEach(() => {
    act(() => renderer?.unmount());
    resize(initialWindow.width);
  });

  it("updates the mounted hook across target widths, breakpoint edges, and folding back", () => {
    act(() => { renderer = create(<Probe />); });
    for (const [width, expected] of [
      [320, "base:false"], [359, "base:false"], [360, "sm:false"], [412, "sm:false"],
      [599, "sm:false"], [600, "md:true"], [839, "md:true"], [840, "lg:true"],
      [1024, "lg:true"], [1200, "xl:true"], [360, "sm:false"]
    ] as const) {
      resize(width);
      expect(renderer.root.findByProps({ testID: "breakpoint" }).props.children).toBe(expected);
    }
  });

  it("fits the parent on resize, changes columns live, and keeps children mounted", () => {
    resize(840);
    let mounts = 0;
    function Item() {
      const [identity] = useState(() => ++mounts);
      return <NativeText>{identity}</NativeText>;
    }
    act(() => {
      renderer = create(<Grid cols={{ base: 1, md: 2, lg: 3 }} gap="md">
        <Item key="a" /><Item key="b" /><Item key="c" />
      </Grid>);
    });
    const measure = (width: number) => act(() => {
      renderer.root.findAllByType(View).find((node) => typeof node.props.onLayout === "function")!
        .props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height: 100 } } });
    });
    const widths = () => [...new Set(renderer.root.findAllByType(View).map((node) =>
      StyleSheet.flatten(node.props.style)?.width).filter((value) => typeof value === "number"))];
    measure(624);
    expect(widths()).toEqual([200]); // Three cells plus two 12dp gaps.
    measure(324);
    expect(widths()).toEqual([100]); // Parent changed; window stayed wide.
    resize(600);
    expect(widths()).toEqual([156]);
    resize(320);
    expect(widths()).toEqual([324]);
    expect(mounts).toBe(3);
  });

  it("inherits the previous column count when a breakpoint is omitted", () => {
    resize(1024);
    act(() => { renderer = create(<Grid cols={{ base: 1, md: 2 }}><View /><View /></Grid>); });
    act(() => {
      renderer.root.findAllByType(View).find((node) => typeof node.props.onLayout === "function")!
        .props.onLayout({ nativeEvent: { layout: { width: 412 } } });
    });
    expect(renderer.root.findAllByType(View).some((node) => StyleSheet.flatten(node.props.style)?.width === 200)).toBe(true);
  });

  it("preserves font scaling, leaves prose uncapped, and caps constrained readouts", () => {
    act(() => { renderer = create(<>
      <Text testID="prose">Copy</Text>
      <Text testID="metric" variant="metric" constrained>7.2</Text>
      <Text testID="override" constrained maxFontSizeMultiplier={3}>Custom</Text>
    </>); });
    const native = (testID: string) => renderer.root.findAllByType(NativeText).find((node) => node.props.testID === testID)!;
    expect(native("prose").props.allowFontScaling).toBe(true);
    expect(native("prose").props.maxFontSizeMultiplier).toBe(0);
    expect(native("metric").props.allowFontScaling).toBe(true);
    expect(native("metric").props.maxFontSizeMultiplier).toBe(2);
    expect(native("override").props.maxFontSizeMultiplier).toBe(3);
  });

  it("delivers token typography to native Text without a compiled stylesheet", () => {
    act(() => { renderer = create(<>
      <Text testID="dashboard" variant="page-title" weight="black">6,842</Text>
      <Text testID="glucose" variant="metric" constrained>120</Text>
      <Text testID="caption" variant="caption" className="mb-sm" style={{ color: "red" }}>Target</Text>
    </>); });
    const native = (testID: string) => renderer.root.findAllByType(NativeText).find((node) => node.props.testID === testID)!;
    expect(StyleSheet.flatten(native("dashboard").props.style)).toMatchObject({ fontSize: 28, lineHeight: 36, fontWeight: "900" });
    expect(StyleSheet.flatten(native("glucose").props.style)).toMatchObject({ fontSize: 44, lineHeight: 48, fontWeight: "900" });
    expect(StyleSheet.flatten(native("caption").props.style)).toMatchObject({ fontSize: 12, lineHeight: 17, fontWeight: "400", color: "red" });
    expect(native("caption").props.className).toContain("mb-sm");
  });
});
