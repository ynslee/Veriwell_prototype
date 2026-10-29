import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "./index";
import { initLanguage, setLanguage, getActiveLanguage } from "./languageService";
import * as registry from "./languages";

jest.mock("../../constants/appConfig", () => ({ appConfig: { translationsBaseUrl: "https://translations.example", translationTimeoutMs: 5000, translationRevalidateMs: 1800000 } }));
jest.mock("./api/deviceLocales", () => ({ readDeviceLanguageCodes: () => ["en"] }));

it("finishes Swedish first and never activates an older Finnish download", async () => {
  jest.spyOn(registry, "getSupportedLanguageCodes").mockReturnValue(registry.languages.slice(0, 3).map(({ code }) => code));
  await AsyncStorage.clear(); await initLanguage();
  const original = global.fetch;
  const finish: Record<string, (response: Response) => void> = {};
  global.fetch = jest.fn((url) => new Promise<Response>((resolve) => { finish[String(url).split("/").at(-1)!] = resolve; }));
  try {
    const first = setLanguage("fi");
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = setLanguage("sv");
    await new Promise((resolve) => setTimeout(resolve, 0));
    const response = (lang: string) => ({ status: 200, headers: { get: (key: string) => key === "etag" ? `"${lang}-v1"` : null }, text: async () => JSON.stringify({ lang, resources: { settings: { language: { title: lang } } } }) }) as unknown as Response;
    finish.sv(response("sv")); await second;
    expect(getActiveLanguage()).toBe("sv");
    finish.fi(response("fi")); await first;
    expect(getActiveLanguage()).toBe("sv");
    expect(i18n.getResource("fi", "settings", "language.title")).toBe("fi");
    expect(await AsyncStorage.getItem("app.language.preference")).toBe("sv");
    expect(global.fetch).toHaveBeenCalledTimes(2);
  } finally { await setLanguage("en"); global.fetch = original; jest.restoreAllMocks(); }
});
