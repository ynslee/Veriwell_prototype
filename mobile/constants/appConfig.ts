const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
const mockSetting = process.env.EXPO_PUBLIC_USE_MOCKS;

/** Runtime mode is centralized here; release bundles can never enable mocks. */
export const appConfig = {
  apiBaseUrl,
  useMocks: __DEV__ && (mockSetting === "true" || (mockSetting === undefined && !apiBaseUrl)),
  // Enable only as part of a future approved medical-device release.
  isMedicalDevice: false
} as const;

if (appConfig.useMocks) console.info("[VeriWell] Mock mode: local fixtures, no backend or real login.");
