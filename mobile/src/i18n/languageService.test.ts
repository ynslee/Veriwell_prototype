jest.mock("./api/languagePreferences", () => ({ readLanguagePreference: jest.fn(), writeLanguagePreference: jest.fn(), clearLanguagePreference: jest.fn() }));
jest.mock("./api/deviceLocales", () => ({ readDeviceLanguageCodes: jest.fn() }));
jest.mock("./loadLanguage", () => ({ loadLanguage: jest.fn(), restoreLanguage: jest.fn(), pruneTranslationCache: jest.fn().mockResolvedValue(undefined) }));

let service: typeof import("./languageService");
let storage: jest.Mocked<typeof import("./api/languagePreferences")>;
let device: jest.Mocked<typeof import("./api/deviceLocales")>;
let loader: jest.Mocked<typeof import("./loadLanguage")>;
let engine: typeof import("./index").default;

beforeEach(() => {
  jest.resetModules();
  storage = jest.requireMock("./api/languagePreferences");
  device = jest.requireMock("./api/deviceLocales");
  loader = jest.requireMock("./loadLanguage");
  const registry: typeof import("./languages") = jest.requireActual("./languages");
  jest.spyOn(registry, "getSupportedLanguageCodes").mockReturnValue(registry.languages.filter((language) => language.enabled || language.developmentFixture).map(({ code }) => code));
  storage.readLanguagePreference.mockResolvedValue(null);
  storage.writeLanguagePreference.mockResolvedValue();
  storage.clearLanguagePreference.mockResolvedValue();
  device.readDeviceLanguageCodes.mockReturnValue(["en-FI"]);
  loader.loadLanguage.mockResolvedValue();
  loader.restoreLanguage.mockResolvedValue();
  service = jest.requireActual("./languageService");
  engine = jest.requireActual("./index").default;
});

it("deduplicates startup and initializes directly in the saved language", async () => {
  storage.readLanguagePreference.mockResolvedValue("fi");
  expect(engine.isInitialized).toBeUndefined();
  await Promise.all([service.initLanguage(), service.initLanguage()]);
  expect(storage.readLanguagePreference).toHaveBeenCalledTimes(1);
  expect(service.getActiveLanguage()).toBe("fi");
  expect(service.getLanguagePreference()).toBe("fi");
  expect(service.getDirection()).toBe("ltr");
});

it("clears an obsolete preference and follows the ordered device languages", async () => {
  storage.readLanguagePreference.mockResolvedValue("removed");
  device.readDeviceLanguageCodes.mockReturnValue(["ko-KR", "fi-SE"]);
  await service.initLanguage();
  expect(storage.clearLanguagePreference).toHaveBeenCalledTimes(1);
  expect(service.getLanguagePreference()).toBe("system");
  expect(service.getActiveLanguage()).toBe("fi");
});

it("stores system as a preference and publishes preference changes even when the language is unchanged", async () => {
  await service.initLanguage();
  const listener = jest.fn();
  const unsubscribe = service.subscribeLanguage(listener);
  await service.setLanguage("en");
  await service.setLanguage("system");
  expect(storage.writeLanguagePreference.mock.calls).toEqual([["en"], ["system"]]);
  expect(service.getLanguagePreference()).toBe("system");
  expect(listener).toHaveBeenCalled();
  unsubscribe();
});

it("waits for resource loading and keeps both language and preference on failure", async () => {
  await service.initLanguage();
  let rejectLoad!: (error: Error) => void;
  loader.loadLanguage.mockImplementationOnce(() => new Promise((_, reject) => { rejectLoad = reject; }));
  const switching = service.setLanguage("fi");
  await Promise.resolve();
  await Promise.resolve();
  expect(service.getActiveLanguage()).toBe("en");
  expect(storage.writeLanguagePreference).not.toHaveBeenCalled();
  rejectLoad(new Error("offline"));
  await expect(switching).rejects.toThrow("offline");
  expect(service.getActiveLanguage()).toBe("en");
  expect(service.getLanguagePreference()).toBe("system");
  expect(service.getLanguageSnapshot().error).toBe("download");
});

it("does not switch when saving the preference fails", async () => {
  await service.initLanguage();
  storage.writeLanguagePreference.mockRejectedValueOnce(new Error("storage denied"));
  await expect(service.setLanguage("fi")).rejects.toThrow("storage denied");
  expect(service.getActiveLanguage()).toBe("en");
  expect(service.getLanguagePreference()).toBe("system");
});

it("continues startup with a reported storage error", async () => {
  storage.readLanguagePreference.mockRejectedValueOnce(new Error("storage denied"));
  await service.initLanguage();
  expect(service.getLanguageSnapshot()).toMatchObject({ ready: true, preference: "system", activeLanguage: "en", error: "load" });
});

it("commits only the latest overlapping choice and rejects disabled languages", async () => {
  await service.initLanguage();
  await Promise.all([service.setLanguage("fi"), service.setLanguage("en")]);
  expect(storage.writeLanguagePreference.mock.calls).toEqual([["en"]]);
  expect(service.getActiveLanguage()).toBe("en");
  await expect(service.setLanguage("sv")).rejects.toThrow("Unsupported");
});

it("follows a changed device preference only in system mode without replacing the sentinel", async () => {
  await service.initLanguage();
  device.readDeviceLanguageCodes.mockReturnValue(["fi-FI"]);
  await service.refreshSystemLanguage();
  expect(service.getActiveLanguage()).toBe("fi");
  expect(service.getLanguagePreference()).toBe("system");
  expect(storage.writeLanguagePreference).not.toHaveBeenCalled();
  await service.setLanguage("en");
  device.readDeviceLanguageCodes.mockClear();
  await service.refreshSystemLanguage();
  expect(device.readDeviceLanguageCodes).not.toHaveBeenCalled();
  expect(service.getActiveLanguage()).toBe("en");
});

it("keeps the current language when foreground resource loading fails", async () => {
  await service.initLanguage();
  device.readDeviceLanguageCodes.mockReturnValue(["fi"]);
  loader.restoreLanguage.mockRejectedValueOnce(new Error("load failed"));
  await service.refreshSystemLanguage();
  expect(service.getActiveLanguage()).toBe("en");
  expect(service.getLanguageSnapshot().error).toBeNull();
});

it("refreshes the picker's detected name without changing an explicit choice", async () => {
  await service.setLanguage("en");
  device.readDeviceLanguageCodes.mockReturnValue(["fi-FI"]);
  storage.writeLanguagePreference.mockClear();
  service.refreshDetectedLanguage();
  expect(service.getLanguageSnapshot().detectedLanguage).toBe("fi");
  expect(service.getActiveLanguage()).toBe("en");
  expect(service.getLanguagePreference()).toBe("en");
  expect(storage.writeLanguagePreference).not.toHaveBeenCalled();
});

it("clears a saved development-only language in production", async () => {
  const registry: typeof import("./languages") = jest.requireActual("./languages");
  jest.mocked(registry.getSupportedLanguageCodes).mockRestore();
  storage.readLanguagePreference.mockResolvedValue("fi");
  device.readDeviceLanguageCodes.mockReturnValue(["fi-FI"]);
  const development = __DEV__;
  try {
    Reflect.set(globalThis, "__DEV__", false);
    await service.initLanguage();
    expect(storage.clearLanguagePreference).toHaveBeenCalledTimes(1);
    expect(service.getLanguagePreference()).toBe("system");
    expect(service.getActiveLanguage()).toBe("en");
    expect(service.getAvailableLanguages().map(({ nativeName }) => nativeName)).toEqual(["English"]);
  } finally {
    Reflect.set(globalThis, "__DEV__", development);
  }
});


it("starts in English on download failure without losing the saved preference, then retries on foreground", async () => {
  storage.readLanguagePreference.mockResolvedValue("fi");
  loader.restoreLanguage.mockRejectedValueOnce(new Error("offline"));
  await service.initLanguage();
  expect(service.getActiveLanguage()).toBe("en");
  expect(service.getLanguagePreference()).toBe("fi");
  expect(storage.clearLanguagePreference).not.toHaveBeenCalled();
  expect(storage.writeLanguagePreference).not.toHaveBeenCalled();
  expect(service.getLanguageSnapshot().error).toBeNull();
  await service.refreshSystemLanguage();
  expect(service.getActiveLanguage()).toBe("fi");
});

it("allows a later selection to win before an earlier download completes", async () => {
  const registry: typeof import("./languages") = jest.requireActual("./languages");
  jest.mocked(registry.getSupportedLanguageCodes).mockReturnValue(registry.languages.slice(0, 3).map(({ code }) => code));
  await service.initLanguage();
  let finishFirst!: () => void, finishSecond!: () => void;
  loader.loadLanguage.mockImplementation((code) => new Promise((resolve) => { if (code === "fi") finishFirst = resolve; else finishSecond = resolve; }));
  const first = service.setLanguage("fi");
  await Promise.resolve(); await Promise.resolve();
  const second = service.setLanguage("sv");
  await Promise.resolve(); await Promise.resolve();
  finishSecond(); await second;
  expect(service.getActiveLanguage()).toBe("sv");
  finishFirst(); await first;
  expect(service.getActiveLanguage()).toBe("sv");
  expect(storage.writeLanguagePreference.mock.calls).toEqual([["sv"]]);
});
