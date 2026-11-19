import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text } from "react-native";
import { useTranslation } from "react-i18next";
import i18n, { resources as bundledResources } from "./index";
import { loadLanguage, restoreLanguage, pruneTranslationCache } from "./loadLanguage";
import { translationSchemaVersion, maxTranslationBytes } from "./translationBundle";

jest.mock("../../constants/appConfig", () => ({ appConfig: { translationsBaseUrl: "https://translations.example", translationTimeoutMs: 5000, translationRevalidateMs: 1800000 } }));
const key = "app.i18n.bundle.fi";
const resources = { settings: { language: { title: "Kieli" } } };
const response = (status = 200, body: unknown = { lang: "fi", resources }, etag = '"v2"') => ({ status, headers: { get: (name: string) => name.toLowerCase() === "etag" ? etag : null }, text: async () => JSON.stringify(body) }) as unknown as Response;
const cache = (overrides = {}) => ({ etag: '"v1"', resources, fetchedAt: 1, lastCheckedAt: 1, schemaVersion: translationSchemaVersion, ...overrides });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
let fetchMock: jest.MockedFunction<typeof fetch>;
const originalFetch = global.fetch;
beforeEach(async () => {
  await AsyncStorage.clear();
  fetchMock = jest.fn(); global.fetch = fetchMock;
  await i18n.changeLanguage("en");
  i18n.removeResourceBundle("fi", "settings");
});
afterEach(async () => { jest.useRealTimers(); global.fetch = originalFetch; await i18n.changeLanguage("en"); });

it("resolves bundled English without storage or network", async () => {
  await loadLanguage("en"); expect(fetchMock).not.toHaveBeenCalled();
});
it("serves cache immediately and 304 changes only lastCheckedAt", async () => {
  const previous = cache(); await AsyncStorage.setItem(key, JSON.stringify(previous));
  fetchMock.mockResolvedValue(response(304));
  await loadLanguage("fi");
  expect(i18n.getResource("fi", "settings", "language.title")).toBe("Kieli");
  await flush();
  const saved = JSON.parse((await AsyncStorage.getItem(key))!);
  expect(saved).toEqual({ ...previous, lastCheckedAt: expect.any(Number) });
  expect(saved.lastCheckedAt).toBeGreaterThan(1);
  expect(fetchMock).toHaveBeenCalledWith("https://translations.example/v1/translations/fi", expect.objectContaining({ headers: expect.objectContaining({ Accept: "application/json", "If-None-Match": '"v1"' }) }));
});
it("200 background refresh updates cache and a mounted component without changing language", async () => {
  await AsyncStorage.setItem(key, JSON.stringify(cache()));
  let finish!: (value: Response) => void;
  fetchMock.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  await loadLanguage("fi"); await i18n.changeLanguage("fi");
  function Label() { const { t } = useTranslation(["settings"]); return <Text>{t("settings:language.title")}</Text>; }
  let renderer!: ReactTestRenderer;
  act(() => { renderer = create(<Label />); });
  expect(renderer.root.findByType(Text).props.children).toBe("Kieli");
  await act(async () => { finish(response(200, { lang: "fi", resources: { settings: { language: { title: "Uusi kieli" } } } })); await flush(); });
  expect(renderer.root.findByType(Text).props.children).toBe("Uusi kieli");
  expect(JSON.parse((await AsyncStorage.getItem(key))!).etag).toBe('"v2"');
  expect(i18n.language).toBe("fi");
  act(() => renderer.unmount());
});
it("refreshes a recently cached empty German bundle on explicit selection", async () => {
  const germanKey = "app.i18n.bundle.de";
  await AsyncStorage.setItem(germanKey, JSON.stringify(cache({ resources: {}, lastCheckedAt: Date.now() })));
  let finish!: (value: Response) => void;
  fetchMock.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  await loadLanguage("de"); await i18n.changeLanguage("de");
  function Label() { const { t } = useTranslation(["settings"]); return <Text>{t("settings:screen.title")}</Text>; }
  let renderer!: ReactTestRenderer;
  act(() => { renderer = create(<Label />); });
  expect(renderer.root.findByType(Text).props.children).toBe("Settings");
  await act(async () => {
    finish(response(200, { lang: "de", resources: { settings: { screen: { title: "Einstellungen" } } } }, '"german-v1"'));
    await flush();
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(renderer.root.findByType(Text).props.children).toBe("Einstellungen");
  expect(JSON.parse((await AsyncStorage.getItem(germanKey))!).etag).toBe('"german-v1"');
  act(() => renderer.unmount());
  i18n.removeResourceBundle("de", "settings");
});
it("rejects no-cache offline and HTTP failures with typed reasons", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("network"));
  await expect(loadLanguage("fi")).rejects.toMatchObject({ name: "TranslationLoadError", reason: "offline" });
  fetchMock.mockResolvedValueOnce(response(503));
  await expect(loadLanguage("fi")).rejects.toMatchObject({ reason: "http", status: 503 });
});
it("times out even if fetch does not cooperate with abort", async () => {
  jest.useFakeTimers(); fetchMock.mockReturnValue(new Promise(() => {}));
  const pending = loadLanguage("fi");
  const rejected = expect(pending).rejects.toMatchObject({ reason: "timeout" });
  await jest.advanceTimersByTimeAsync(5001); await rejected;
});
it.each(["not json", JSON.stringify(cache({ schemaVersion: 999 })), JSON.stringify(cache({ resources: { settings: { bad: 3 } } }))])("deletes corrupt or obsolete cache: %s", async (value) => {
  await AsyncStorage.setItem(key, value); fetchMock.mockResolvedValue(response());
  await loadLanguage("fi");
  expect(AsyncStorage.removeItem).toHaveBeenCalledWith(key);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it.each([
  { lang: "sv", resources },
  { lang: "fi", resources: { settings: { bad: 4 } } },
  { lang: "fi", resources: { settings: { bad: "a".repeat(maxTranslationBytes) } } },
  { lang: "fi", resources: [] },
  { lang: "fi", resources: JSON.parse('{"settings":{"__proto__":{"polluted":"yes"}}}') }
])("rejects invalid response without caching it", async (body) => {
  fetchMock.mockResolvedValue(response(200, body));
  await expect(loadLanguage("fi")).rejects.toMatchObject({ reason: "invalid" });
  expect(await AsyncStorage.getItem(key)).toBeNull();
});
it("keeps a valid previous cache on an invalid background response or network error", async () => {
  const previous = JSON.stringify(cache()); await AsyncStorage.setItem(key, previous);
  fetchMock.mockResolvedValueOnce(response(200, { lang: "wrong", resources }));
  await loadLanguage("fi"); await flush(); expect(await AsyncStorage.getItem(key)).toBe(previous);
  fetchMock.mockRejectedValueOnce(new Error("offline"));
  await loadLanguage("fi"); await flush(); expect(await AsyncStorage.getItem(key)).toBe(previous);
});
it("deduplicates concurrent calls for the same language", async () => {
  let finish!: (value: Response) => void;
  fetchMock.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const first = loadLanguage("fi"), second = loadLanguage("fi");
  await flush(); expect(fetchMock).toHaveBeenCalledTimes(1);
  finish(response()); await Promise.all([first, second]);
});
it("throttles startup/foreground revalidation but explicit selection bypasses it", async () => {
  await AsyncStorage.setItem(key, JSON.stringify(cache({ lastCheckedAt: Date.now() })));
  fetchMock.mockResolvedValue(response(304));
  await restoreLanguage("fi"); expect(fetchMock).not.toHaveBeenCalled();
  await loadLanguage("fi"); await flush(); expect(fetchMock).toHaveBeenCalledTimes(1);
  await restoreLanguage("fi"); expect(fetchMock).toHaveBeenCalledTimes(1);
});
it("refreshes a recent cache missing a newly added feature namespace once on startup", async () => {
  const previous = Object.fromEntries(Object.keys(bundledResources).filter(namespace => namespace !== "meals").map(namespace => [namespace, {}]));
  await AsyncStorage.setItem("app.i18n.bundle.sv", JSON.stringify(cache({ resources: previous, lastCheckedAt: Date.now() })));
  fetchMock.mockResolvedValue(response(200, { lang: "sv", resources: { ...previous, meals: { form: { name: { label: "Måltidens namn" } } } } }, '"with-meals"'));
  await restoreLanguage("sv"); await flush();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(i18n.getResource("sv", "meals", "form.name.label")).toBe("Måltidens namn");
  await restoreLanguage("sv"); expect(fetchMock).toHaveBeenCalledTimes(1);
  for (const namespace of Object.keys(bundledResources)) i18n.removeResourceBundle("sv", namespace);
});
it("prunes only translation entries outside active and explicit preference", async () => {
  for (const code of ["fi", "sv", "de"]) await AsyncStorage.setItem(`app.i18n.bundle.${code}`, "entry");
  await AsyncStorage.setItem("app.language.preference", "sv");
  await pruneTranslationCache("fi", "sv");
  expect(await AsyncStorage.getAllKeys()).toEqual(expect.arrayContaining(["app.i18n.bundle.fi", "app.i18n.bundle.sv", "app.language.preference"]));
  expect(await AsyncStorage.getItem("app.i18n.bundle.de")).toBeNull();
  await AsyncStorage.setItem("app.i18n.bundle.system", "invalid entry");
  await pruneTranslationCache("fi", "system");
  expect(await AsyncStorage.getItem("app.i18n.bundle.sv")).toBeNull();
  expect(await AsyncStorage.getItem("app.i18n.bundle.system")).toBeNull();
});
