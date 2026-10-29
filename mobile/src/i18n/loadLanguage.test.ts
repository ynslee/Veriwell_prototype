import { defaultLanguage } from "./languages";
import { loadLanguage } from "./loadLanguage";

it("accepts the bundled default language", async () => {
  await expect(loadLanguage(defaultLanguage)).resolves.toBeUndefined();
});

it("rejects unavailable resources so callers can retain their current language", async () => {
  await expect(loadLanguage("unavailable")).rejects.toThrow("not bundled");
});
