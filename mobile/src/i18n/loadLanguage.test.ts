import { defaultLanguage, languages } from "./languages";
import { loadLanguage } from "./loadLanguage";
import i18n from "./index";

it("accepts the bundled default language", async () => {
  await expect(loadLanguage(defaultLanguage)).resolves.toBeUndefined();
});

it("rejects unavailable resources so callers can retain their current language", async () => {
  await expect(loadLanguage("unavailable")).rejects.toThrow("not bundled");
});

it("loads the partial development fixture with English fallbacks", async () => {
  const code = languages.find((language) => language.developmentFixture)!.code;
  await loadLanguage(code);
  await i18n.changeLanguage(code);
  expect(i18n.t("settings:language.title")).toBe("Kieli");
  expect(i18n.t("settings:screen.timeFormatHeading")).toBe("Time format");
  await i18n.changeLanguage(defaultLanguage);
});

it("rejects the development language in production", async () => {
  const original = __DEV__;
  try {
    Reflect.set(globalThis, "__DEV__", false);
    await expect(loadLanguage(languages.find((language) => language.developmentFixture)!.code)).rejects.toThrow("not bundled");
  } finally {
    Reflect.set(globalThis, "__DEV__", original);
  }
});
