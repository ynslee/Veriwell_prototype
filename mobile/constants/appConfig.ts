/** Release capabilities, controlled in code rather than through user settings. */
export const appConfig = {
  // Enable only as part of a future approved medical-device release.
  isMedicalDevice: false
} as const;
