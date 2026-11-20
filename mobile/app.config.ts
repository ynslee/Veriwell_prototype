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
    plugins: [
      ...(config.plugins ?? []),
      ["expo-localization", { supportedLocales: { ios: supportedLocales, android: supportedLocales } }],
      "expo-splash-screen",
      ["@sentry/react-native/expo", {
        organization: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        url: "https://sentry.io/",
        useNativeInit: false,
        disableAutoUpload: process.env.SENTRY_UPLOAD_ENABLED !== "true"
      }],
      "./plugins/withTelemetryPrivacy.cjs"
    ]
  };
}
