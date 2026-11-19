import "tsx/cjs";
import type { ConfigContext, ExpoConfig } from "expo/config";
import { getSupportedLanguageCodes } from "./src/i18n/languages";

export default function appConfig({ config }: ConfigContext): ExpoConfig {
  // Availability is shared with the remote loader and language picker.
  const supportedLocales = getSupportedLanguageCodes();
  return {
    ...config,
    name: config.name ?? "VeriWell",
    slug: config.slug ?? "veriwell-mobile",
    locales: { ...config.locales, en: "./assets/locales/en.json", fi: "./assets/locales/fi.json", sv: "./assets/locales/sv.json", de: "./assets/locales/de.json" },
    plugins: [
      ...(config.plugins ?? []),
      ["expo-localization", { supportedLocales: { ios: supportedLocales, android: supportedLocales } }],
      "expo-splash-screen",
      [
        "expo-image-picker",
        {
          cameraPermission:
            "Allow Veriwell to use your camera to photograph meals.",
          photosPermission:
            "Allow Veriwell to access photos you choose for meal logging.",
          microphonePermission: false,
        },
      ],
    ]
  };
}
