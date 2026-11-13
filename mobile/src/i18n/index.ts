// Hermes may lack PluralRules; install CLDR rules before i18next caches any.
import "intl-pluralrules";
import i18n, { init, changeLanguage } from "i18next";
import { defaultLanguage } from "./languages";

import common from "./locales/en/common.json";
import navigation from "./locales/en/navigation.json";
import auth from "./locales/en/auth.json";
import glucose from "./locales/en/glucose.json";
import settings from "./locales/en/settings.json";
import today from "./locales/en/today.json";
import meals from "./locales/en/meals.json";
import history from "./locales/en/history.json";
import trends from "./locales/en/trends.json";
import medications from "./locales/en/medications.json";
import coach from "./locales/en/coach.json";

export const resources = { common, navigation, auth, glucose, settings, today, meals, history, trends, medications, coach };

const initialResources: Record<string, Record<string, object>> = { [defaultLanguage]: resources };

export function registerLanguageResources(code: string, namespaces: Record<string, object>) {
  if (i18n.isInitialized) {
    for (const [namespace, values] of Object.entries(namespaces)) i18n.addResourceBundle(code, namespace, values, true, true);
  } else {
    initialResources[code] = { ...initialResources[code], ...namespaces };
  }
}

export async function initializeI18n(language: string) {
  if (i18n.isInitialized) {
    await changeLanguage(language);
    return;
  }
  await init({
    resources: initialResources,
    lng: language,
    fallbackLng: defaultLanguage,
    defaultNS: "common",
    initAsync: false,
    react: { bindI18nStore: "added removed" },
    interpolation: { escapeValue: false }
  });
}

export default i18n;
