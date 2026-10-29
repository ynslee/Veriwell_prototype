const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
const mockSetting = process.env.EXPO_PUBLIC_USE_MOCKS;

/** Runtime mode is centralized here; release bundles can never enable mocks. */
export const appConfig = {
  apiBaseUrl,
  translationsBaseUrl: process.env.EXPO_PUBLIC_TRANSLATIONS_BASE_URL?.trim() || apiBaseUrl,
  translationTimeoutMs: positiveNumber(process.env.EXPO_PUBLIC_TRANSLATION_TIMEOUT_MS, 5_000),
  translationRevalidateMs: positiveNumber(process.env.EXPO_PUBLIC_TRANSLATION_REVALIDATE_MINUTES, 30) * 60_000,
  useMocks: __DEV__ && (mockSetting === "true" || (mockSetting === undefined && !apiBaseUrl)),
  // Enable only as part of a future approved medical-device release.
  isMedicalDevice: false
} as const;

if (appConfig.useMocks) console.info("[VeriWell] Mock mode: local fixtures, no backend or real login.");

function positiveNumber(value: string | undefined, fallback: number) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}
