import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { CheckIcon } from "phosphor-react-native";
import { LanguageSetting } from "./LanguageSetting";
import * as service from "../src/i18n/languageService";
import * as registry from "../src/i18n/languages";
import * as loader from "../src/i18n/loadLanguage";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../src/i18n/api/deviceLocales", () => ({ readDeviceLanguageCodes: () => ["en-FI"] }));

let renderer: ReactTestRenderer;
beforeEach(async () => {
  jest.spyOn(service, "getAvailableLanguages").mockReturnValue(registry.getEnabledLanguages());
  jest.spyOn(registry, "getSupportedLanguageCodes").mockReturnValue(registry.getEnabledLanguages().map(({ code }) => code));
  await service.setLanguage("system");
});
afterEach(async () => {
  act(() => renderer?.unmount());
  jest.restoreAllMocks();
  await service.setLanguage("system");
});
const button = (label: string) => renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function");

it("hides the setting when production has just one enabled language", () => {
  jest.mocked(service.getAvailableLanguages).mockReturnValue(registry.getEnabledLanguages().filter(({ code }) => code === registry.defaultLanguage));
  act(() => { renderer = create(<LanguageSetting />); });
  expect(renderer.toJSON()).toBeNull();
});

it("offers system first, native names, a checkmark and selected radio state", async () => {
  act(() => { renderer = create(<LanguageSetting />); });
  act(() => button("Language, System default (English)").props.onPress());
  const radios = () => renderer.root.findAll((node) => node.props.accessibilityRole === "radio" && typeof node.props.onPress === "function");
  expect(radios().map((node) => node.props.accessibilityLabel)).toEqual(["System default (English)", ...registry.getEnabledLanguages().map(({ nativeName }) => nativeName)]);
  expect(radios()[0].props.accessibilityState.selected).toBe(true);
  expect(renderer.root.findAllByType(CheckIcon)).toHaveLength(1);
  await act(async () => { button("English").props.onPress(); });
  expect(service.getLanguagePreference()).toBe("en");
  expect(button("English").props.accessibilityState.selected).toBe(true);
  await act(async () => { button("System default (English)").props.onPress(); });
  expect(service.getLanguagePreference()).toBe("system");
});

it("surfaces a failed load and retains the selected option", async () => {
  act(() => { renderer = create(<LanguageSetting />); });
  act(() => button("Language, System default (English)").props.onPress());
  jest.spyOn(loader, "loadLanguage").mockRejectedValueOnce(new Error("load failed"));
  await act(async () => { button("Suomi").props.onPress(); });
  expect(service.getActiveLanguage()).toBe("en");
  expect(button("System default (English)").props.accessibilityState.selected).toBe(true);
  expect(JSON.stringify(renderer.toJSON())).toContain("Couldn't download this language. Check your connection and try again.");
  expect(service.getLanguagePreference()).toBe("system");
  expect(await AsyncStorage.getItem("app.language.preference")).toBe("system");
  jest.mocked(loader.loadLanguage).mockResolvedValueOnce();
  await act(async () => { button("Retry download").props.onPress(); });
  expect(service.getLanguagePreference()).toBe("fi");
  expect(service.getActiveLanguage()).toBe("fi");
});

it("shows the pending language in the row while downloading", async () => {
  let finish!: () => void;
  jest.spyOn(loader, "loadLanguage").mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  act(() => { renderer = create(<LanguageSetting />); });
  act(() => button("Language, System default (English)").props.onPress());
  await act(async () => { button("Suomi").props.onPress(); });
  expect(JSON.stringify(renderer.toJSON())).toContain("Downloading Suomi…");
  expect(button("Language, System default (English)").props.accessibilityState.busy).toBe(true);
  await act(async () => { finish(); });
  expect(service.getActiveLanguage()).toBe("fi");
});
