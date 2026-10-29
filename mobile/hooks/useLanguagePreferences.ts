import { useSyncExternalStore } from "react";
import { getAvailableLanguages, getLanguageSnapshot, refreshDetectedLanguage, setLanguage, subscribeLanguage } from "../src/i18n/languageService";
import { getLanguage } from "../src/i18n/languages";

export function useLanguagePreferences() {
  const snapshot = useSyncExternalStore(subscribeLanguage, getLanguageSnapshot, getLanguageSnapshot);
  return {
    ...snapshot,
    languages: getAvailableLanguages(),
    detectedNativeName: getLanguage(snapshot.detectedLanguage)!.nativeName,
    selectedNativeName: getLanguage(snapshot.activeLanguage)!.nativeName,
    pendingNativeName: getLanguage(snapshot.pendingLanguage === "system" ? snapshot.detectedLanguage : snapshot.pendingLanguage ?? snapshot.activeLanguage)!.nativeName,
    setLanguage,
    refreshDetectedLanguage
  };
}
