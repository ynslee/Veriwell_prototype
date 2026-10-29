import AsyncStorage from "@react-native-async-storage/async-storage";
import { clearLanguagePreference, readLanguagePreference, writeLanguagePreference } from "./languagePreferences";

it("persists only the preference under one key, including the system sentinel", async () => {
  await writeLanguagePreference("system");
  expect(await readLanguagePreference()).toBe("system");
  expect(AsyncStorage.setItem).toHaveBeenLastCalledWith("app.language.preference", "system");
  await clearLanguagePreference();
  expect(await readLanguagePreference()).toBeNull();
});
