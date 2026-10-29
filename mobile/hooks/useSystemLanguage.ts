import { useEffect } from "react";
import { AppState } from "react-native";
import { refreshSystemLanguage } from "../src/i18n/languageService";

export function useSystemLanguage() {
  useEffect(() => {
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active" && previous !== "active") {
        // The service skips device reads for explicit choices and reports errors
        // in its snapshot, which the Settings picker can display in any language.
        void refreshSystemLanguage().catch(() => undefined);
      }
      previous = next;
    });
    return () => subscription.remove();
  }, []);
}
