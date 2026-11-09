import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Modal, ScrollView, StyleSheet, Text as NativeText, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Tabs, router } from "expo-router";
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from "expo-router/js-tabs";
import TabsLayout from "../app/(tabs)/_layout";
import { AppTabBar } from "../components/AppTabBar";
import { ScreenContainer, ScreenSafeAreaEdgesContext } from "../components/ScreenContainer";
import { Screen } from "../components/ui/Screen";

jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("expo-router/js-tabs", () => ({
  BottomTabBarHeightCallbackContext: jest.requireActual("react").createContext(undefined)
}));
jest.mock("expo-router", () => {
  const Navigator = ({ children }: { children: React.ReactNode }) => children;
  return { Tabs: Object.assign(Navigator, { Screen: () => null }), router: { push: jest.fn() } };
});
jest.mock("phosphor-react-native", () => ({
  HouseIcon: () => null, ChartBarIcon: () => null, PlusIcon: () => null, ChatCircleDotsIcon: () => null,
  DropIcon: () => null, ForkKnifeIcon: () => null, XIcon: () => null
}));
jest.mock("../assets/icons/care-team.svg", () => () => null);

describe("navigation sizing and safe-area ownership", () => {
  let renderer: ReactTestRenderer;
  afterEach(() => act(() => renderer?.unmount()));

  function buttons() {
    return renderer.root.findAll((node) => node.props.accessibilityRole === "tab"
      && typeof node.props.onPress === "function" && typeof node.type !== "string");
  }

  function tabProps() {
    act(() => { renderer = create(<TabsLayout />); });
    const commonOptions = renderer.root.findByType(Tabs).props.screenOptions;
    const screens = renderer.root.findAllByType(Tabs.Screen).map((node) => node.props);
    const routes = screens.map((props) => ({ key: props.name, name: props.name, params: { preserved: true } }));
    const descriptors = Object.fromEntries(screens.map((props) => [props.name, {
      options: { ...commonOptions, ...props.options,
        // Match Expo Router's translation of href:null before calling a custom bar.
        ...(props.options.href === null ? { tabBarItemStyle: { display: "none" } } : {}) }
    }]));
    const navigateToTab = jest.fn();
    const emit = jest.fn((event: { type: string; target: string }) => {
      const result = { ...event, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
      const screen = screens.find((props) => props.name === event.target);
      screen?.listeners?.[event.type]?.(result);
      return result;
    });
    return { state: { key: "tabs", index: 0, routes }, descriptors,
      navigateToTab, emitter: { emit }, insets: { top: 0, left: 0, right: 0, bottom: 34 }
    } as unknown as BottomTabBarProps;
  }

  it("preserves tab selection, hidden routes, Add interception and long-press events", () => {
    const props = tabProps();
    act(() => renderer.update(<AppTabBar {...props} />));
    const labels = [...new Set(buttons().map((node) => node.props.accessibilityLabel))];
    expect(labels).toEqual(["Home", "Review", "Add", "Coach", "Care"]);
    const press = (label: string) => buttons().find((node) => node.props.accessibilityLabel === label)!;
    expect(press("Home").props.accessibilityState.selected).toBe(true);
    act(() => press("Home").props.onPress());
    expect(props.navigateToTab).not.toHaveBeenCalled();
    act(() => press("Review").props.onPress());
    expect(props.navigateToTab).toHaveBeenCalledWith("history");
    jest.mocked(props.navigateToTab).mockClear();
    act(() => press("Add").props.onPress());
    expect(props.emitter.emit).toHaveBeenCalledWith({ type: "tabPress", target: "add", canPreventDefault: true });
    expect(router.push).not.toHaveBeenCalled();
    expect(props.navigateToTab).not.toHaveBeenCalled();
    act(() => press("Care").props.onLongPress());
    expect(props.emitter.emit).toHaveBeenCalledWith({ type: "tabLongPress", target: "settings" });
    act(() => renderer.update(<AppTabBar {...props} state={{ ...props.state, index: 1 }} />));
    expect(press("Review").props.accessibilityState.selected).toBe(true);
    expect(press("Home").props.accessibilityState.selected).toBe(false);
  });

  function openChooser() {
    const addScreen = renderer.root.findAllByType(Tabs.Screen).find(node => node.props.name === "add")!;
    const event = { preventDefault: jest.fn() };
    act(() => addScreen.props.listeners.tabPress(event));
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(renderer.root.findByType(Modal).props.visible).toBe(true);
    expect(router.push).not.toHaveBeenCalled();
  }

  it.each([
    ["Add glucose", "/glucose/add"],
    ["Log meal", { pathname: "/today", params: { area: "meal" } }]
  ])("opens the chooser before navigating through %s", (label, destination) => {
    act(() => { renderer = create(<TabsLayout />); });
    expect(renderer.root.findByType(Modal).props.visible).toBe(false);
    openChooser();
    const choice = renderer.root.find(node => node.props.accessibilityLabel === label
      && typeof node.props.onPress === "function" && typeof node.type !== "string");
    act(() => choice.props.onPress());
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith(destination);
    expect(renderer.root.findByType(Modal).props.visible).toBe(false);
  });

  it.each(["backdrop", "close button", "native back"])("dismisses the chooser using %s without navigation", dismissal => {
    act(() => { renderer = create(<TabsLayout />); });
    openChooser();
    const closeControls = renderer.root.findAll(node => node.props.accessibilityLabel === "Close"
      && typeof node.props.onPress === "function" && typeof node.type !== "string");
    expect(closeControls).toHaveLength(2);
    act(() => {
      if (dismissal === "native back") renderer.root.findByType(Modal).props.onRequestClose();
      else closeControls[dismissal === "backdrop" ? 0 : 1].props.onPress();
    });
    expect(renderer.root.findByType(Modal).props.visible).toBe(false);
    expect(router.push).not.toHaveBeenCalled();
    openChooser(); // Dismissal leaves the chooser usable on the next Add press.
  });

  it("allows labels to wrap and reports measured height after text or inset changes", () => {
    const props = tabProps();
    const reportHeight = jest.fn();
    act(() => renderer.update(<BottomTabBarHeightCallbackContext value={reportHeight}>
      <AppTabBar {...props} />
    </BottomTabBarHeightCallbackContext>));
    const labels = renderer.root.findAllByType(NativeText);
    expect(labels.map((node) => node.props.children)).toEqual(["Home", "Review", "Coach", "Care"]);
    for (const label of labels) {
      expect(label.props.allowFontScaling).toBe(true);
      expect(label.props.maxFontSizeMultiplier).toBe(2);
      expect(label.props.numberOfLines).toBeUndefined();
      expect(StyleSheet.flatten(label.props.style)).toMatchObject({ fontSize: 12, lineHeight: 17 });
    }
    expect(renderer.root.findByType(SafeAreaView).props.edges).toEqual(["right", "bottom", "left"]);
    const shell = renderer.root.findAllByType(View).find((node) => typeof node.props.onLayout === "function")!;
    expect(StyleSheet.flatten(shell.props.style).height).toBeUndefined();
    for (const height of [103, 120, 69]) {
      act(() => shell.props.onLayout({ nativeEvent: { layout: { height } } }));
      expect(reportHeight).toHaveBeenLastCalledWith(height);
    }
  });

  it("claims each inset once for tabs, native headers and full-screen forms", () => {
    const content = <NativeText>Screen content</NativeText>;
    act(() => { renderer = create(<ScreenContainer>{content}</ScreenContainer>); });
    expect(renderer.root.findByType(SafeAreaView).props.edges).toEqual(["top", "right", "bottom", "left"]);
    const expectSectionSpacing = () => expect(StyleSheet.flatten(
      renderer.root.findByType(ScrollView).props.contentContainerStyle
    ).paddingBottom).toBe(24);
    expectSectionSpacing();
    act(() => renderer.update(<ScreenSafeAreaEdgesContext value={["top", "right", "left"]}>
      <ScreenContainer>{content}</ScreenContainer>
    </ScreenSafeAreaEdgesContext>));
    expect(renderer.root.findByType(SafeAreaView).props.edges).toEqual(["top", "right", "left"]);
    expectSectionSpacing(); // The in-flow tab bar already reserves its entire height.
    act(() => renderer.update(<ScreenContainer edges={["right", "bottom", "left"]}>{content}</ScreenContainer>));
    expect(renderer.root.findByType(SafeAreaView).props.edges).toEqual(["right", "bottom", "left"]);
    expectSectionSpacing();
    act(() => renderer.update(<Screen bottomOffset={52}>{content}</Screen>));
    expect(StyleSheet.flatten(renderer.root.findByType(ScrollView).props.contentContainerStyle).paddingBottom).toBe(76);
  });
});
