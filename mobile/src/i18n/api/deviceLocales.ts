import { getLocales } from "expo-localization";

export function readDeviceLanguageCodes(): string[] {
  // getLocales preserves preference order. Region, country and timezone are
  // intentionally absent from the language-selection input.
  return getLocales().map((locale) => locale.languageCode ?? locale.languageTag);
}
