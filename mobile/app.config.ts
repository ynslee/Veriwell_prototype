import "tsx/cjs";
import type { ConfigContext, ExpoConfig } from "expo/config";
import { getSupportedLanguageCodes } from "./src/i18n/languages";

export default function appConfig({ config }: ConfigContext): ExpoConfig {
  // Native settings advertise live translations only. The temporary JS fixture
  // is deliberately absent from OS language settings until Phase 3 ships it.
  const supportedLocales = getSupportedLanguageCodes();
  return {
    ...config,
    name: config.name ?? "VeriWell",
    slug: config.slug ?? "veriwell-mobile",
    plugins: [
      ...(config.plugins ?? []),
      ["expo-localization", { supportedLocales: { ios: supportedLocales, android: supportedLocales } }],
      "expo-splash-screen"
    ]
  };
}
