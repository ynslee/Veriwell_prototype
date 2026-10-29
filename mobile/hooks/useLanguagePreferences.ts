import { useSyncExternalStore } from "react";
import { getAvailableLanguages, getLanguageSnapshot, setLanguage, subscribeLanguage } from "../src/i18n/languageService";
import { getLanguage } from "../src/i18n/languages";

export function useLanguagePreferences() {
  const snapshot = useSyncExternalStore(subscribeLanguage, getLanguageSnapshot, getLanguageSnapshot);
  return {
    ...snapshot,
    languages: getAvailableLanguages(),
    detectedNativeName: getLanguage(snapshot.detectedLanguage)!.nativeName,
    selectedNativeName: getLanguage(snapshot.activeLanguage)!.nativeName,
    setLanguage
  };
}
