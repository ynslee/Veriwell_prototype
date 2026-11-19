import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";
import RootLayout from "../../app/_layout";
import TabsLayout from "../../app/(tabs)/_layout";
import { LanguageSetting } from "../../components/LanguageSetting";
import { PickerDialog } from "../../components/PickerDialog";
import { useTimePreferences } from "../../hooks/useTimePreferences";
import i18n from "./index";
import { initLanguage, setLanguage } from "./languageService";
import { formatDayLabel } from "../../utils/date";
import { getCalendarMonth } from "../../utils/datePicker";
import { formatNumber } from "./format";
import { timeOptions } from "../../utils/time";

jest.mock("../../global.css", () => ({}));
jest.mock("react-native-gesture-handler", () => ({}));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn().mockResolvedValue(true), hideAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock("./api/translationsApi", () => ({ fetchTranslation: async () => ({ status: 200, etag: '"test-fi"', text: JSON.stringify({ lang: "fi", resources: { common: { actions: { save: "Tallenna" } }, settings: { screen: { title: "Asetukset" }, language: { title: "Kieli", systemLabel: "Järjestelmän oletus", systemDetected: "Järjestelmän oletus ({{language}})" } } } }) }) }));
jest.mock("./api/deviceLocales", () => ({ readDeviceLanguageCodes: () => ["en-FI"] }));
jest.mock("expo-router", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  const navigator = (prefix: string) => Object.assign(
    ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
    {
      Screen: ({ name, options }: { name: string; options?: { title?: string } }) => React.createElement(Text, { testID: `${prefix}:${name}` }, options?.title),
      Protected: ({ guard, children }: { guard: boolean; children: React.ReactNode }) => guard ? children : null
    }
  );
  return { Stack: navigator("stack"), Tabs: navigator("tab"), useSegments: () => ["(tabs)", "settings"], router: { back: jest.fn(), push: jest.fn() } };
});
jest.mock("../../features/auth", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({ status: "authenticated", profile: { id: "test-user" } })
}));
jest.mock("../../features/glucose", () => ({
  GlucoseProvider: ({ children }: { children: React.ReactNode }) => children,
  useGlucoseBackend: jest.fn()
}));
jest.mock("../../features/medications/hooks/MedicationProvider", () => ({ MedicationProvider: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("../../providers/AppQueryProvider", () => ({ AppQueryProvider: ({ children }: { children: React.ReactNode }) => children }));

function Screen() {
  const { t } = useTranslation(["settings", "common"]);
  const { formatTime } = useTimePreferences();
  return <View>
    <Text testID="screen-title">{t("settings:screen.title")}</Text>
    <Text testID="formatted-time">{formatTime(new Date(2000, 0, 1, 20, 5))}</Text>
    <LanguageSetting />
    <PickerDialog title={t("common:calendar.title")} onClose={() => {}}><Text>{t("common:actions.save")}</Text></PickerDialog>
  </View>;
}

let renderer: ReactTestRenderer;
afterEach(async () => {
  act(() => renderer?.unmount());
  await setLanguage("system");
  i18n.removeResourceBundle("fi", "navigation");
});

it("switches screen, navigation setup, an already-open modal and formatting through the real picker", async () => {
  await initLanguage();
  await act(async () => { renderer = create(<><RootLayout /><TabsLayout /><Screen /></>); });
  const button = (label: string) => renderer.root.find((node) => node.props?.accessibilityLabel === label && typeof node.props?.onPress === "function");
  const text = (testID: string) => renderer.root.findAllByType(Text).find((node) => node.props.testID === testID)!.props.children;
  expect(text("screen-title")).toBe("Settings");
  act(() => button("Language, System default (English)").props.onPress());
  // Extra test-only strings prove both navigator setups subscribe to changes;
  // the mocked server response deliberately falls back to English here.
  i18n.addResourceBundle("fi", "navigation", { screens: { addGlucoseTitle: "Lisää mittaus", homeTab: "Koti" } });
  await act(async () => { button("Suomi").props.onPress(); });
  expect(text("screen-title")).toBe("Asetukset");
  expect(text("stack:glucose/add")).toBe("Lisää mittaus");
  expect(text("tab:today")).toBe("Koti");
  expect(JSON.stringify(renderer.toJSON())).toContain("Tallenna");
  expect(JSON.stringify(renderer.toJSON())).toContain("Kieli");
  expect(button("Suomi").props.accessibilityState.selected).toBe(true);
  expect(text("formatted-time")).toBe(new Intl.DateTimeFormat("fi", timeOptions("24h")).format(new Date(2000, 0, 1, 20, 5)));
  expect(formatNumber(1234.5)).toBe(new Intl.NumberFormat("fi").format(1234.5));
  expect(getCalendarMonth(2000, 0).label).toBe(new Date(2000, 0, 1).toLocaleDateString("fi", { month: "long", year: "numeric" }));
  expect(formatDayLabel("2000-01-01T12:00:00Z")).toBe(new Intl.DateTimeFormat("fi", { month: "short", day: "numeric" }).format(new Date(2000, 0, 1)));
  expect(i18n.t("settings:screen.timeFormatHeading")).toBe("Time format");
  expect(await AsyncStorage.getItem("app.language.preference")).toBe("fi");
});

it("restores the persisted choice in a fresh service without initializing English first", async () => {
  await setLanguage("fi");
  let fresh!: typeof import("./languageService");
  let freshEngine!: typeof i18n;
  jest.isolateModules(() => {
    fresh = jest.requireActual("./languageService");
    freshEngine = jest.requireActual("./index").default;
  });
  expect(freshEngine.isInitialized).toBeUndefined();
  await fresh.initLanguage();
  expect(fresh.getLanguagePreference()).toBe("fi");
  expect(fresh.getActiveLanguage()).toBe("fi");
  expect(freshEngine.t("settings:screen.title")).toBe("Asetukset");
});
