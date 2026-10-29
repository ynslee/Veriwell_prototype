import i18n, { use as registerPlugin } from "i18next";
import { initReactI18next } from "react-i18next";

import common from "./locales/en/common.json";
import navigation from "./locales/en/navigation.json";
import auth from "./locales/en/auth.json";
import glucose from "./locales/en/glucose.json";
import settings from "./locales/en/settings.json";
import today from "./locales/en/today.json";
import history from "./locales/en/history.json";
import trends from "./locales/en/trends.json";
import medications from "./locales/en/medications.json";
import coach from "./locales/en/coach.json";

export const resources = { common, navigation, auth, glucose, settings, today, history, trends, medications, coach };

void registerPlugin(initReactI18next).init({
  resources: { en: resources },
  lng: "en",
  fallbackLng: "en",
  defaultNS: "common",
  initAsync: false,
  interpolation: { escapeValue: false }
});

export default i18n;
