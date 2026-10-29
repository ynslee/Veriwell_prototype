import { useState } from "react";
import { useLanguagePreferences } from "./useLanguagePreferences";
import type { LanguagePreference } from "../src/i18n/languages";

export function useLanguagePicker() {
  const preferences = useLanguagePreferences();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  return {
    ...preferences, open, pending,
    visible: preferences.languages.length > 1,
    show: () => { preferences.refreshDetectedLanguage(); setOpen(true); },
    close: () => { if (!pending) setOpen(false); },
    select: async (choice: LanguagePreference) => {
      if (pending) return;
      setPending(true);
      try { await preferences.setLanguage(choice); }
      catch { /* The service exposes a reactive error code for translated UI. */ }
      finally { setPending(false); }
    }
  };
}
