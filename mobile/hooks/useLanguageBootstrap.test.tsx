import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { initLanguage } from "../src/i18n/languageService";
import { useLanguageBootstrap } from "./useLanguageBootstrap";

jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn().mockResolvedValue(true), hideAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock("../src/i18n/languageService", () => ({ initLanguage: jest.fn() }));
const preventCallsAtModuleLoad = jest.mocked(SplashScreen.preventAutoHideAsync).mock.calls.length;

it("gates the tree until language initialization and holds the splash until its first layout", async () => {
  let finish!: () => void;
  jest.mocked(initLanguage).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  function Root() {
    const { ready, onReadyLayout } = useLanguageBootstrap();
    return ready ? <View onLayout={onReadyLayout}><Text>Ready</Text></View> : null;
  }
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(<Root />); });
  expect(renderer.toJSON()).toBeNull();
  expect(preventCallsAtModuleLoad).toBe(1);
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  await act(async () => { finish(); });
  expect(renderer.root.findByType(Text).props.children).toBe("Ready");
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  act(() => renderer.root.findByType(View).props.onLayout());
  expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
  act(() => renderer.unmount());
});
