import { useState } from "react";
import { useLanguagePreferences } from "./useLanguagePreferences";
import type { LanguagePreference } from "../src/i18n/languages";

export function useLanguagePicker() {
  const preferences = useLanguagePreferences();
  const [open, setOpen] = useState(false);
  return {
    ...preferences, open, pending: preferences.pendingLanguage !== null,
    visible: preferences.languages.length > 1,
    show: () => { preferences.refreshDetectedLanguage(); setOpen(true); },
    close: () => setOpen(false),
    select: async (choice: LanguagePreference) => {
      try { await preferences.setLanguage(choice); }
      catch { /* The service exposes a reactive error code for translated UI. */ }
    },
    retry: async () => {
      if (preferences.retryChoice !== null) {
        try { await preferences.setLanguage(preferences.retryChoice); } catch { /* Keep the reactive retry state. */ }
      }
    }
  };
}
