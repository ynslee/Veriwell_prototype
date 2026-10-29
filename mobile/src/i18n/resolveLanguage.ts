import { defaultLanguage } from "./languages";

type LanguageResolution = {
  storedChoice?: string | null;
  deviceLanguageCodes: readonly string[];
  supportedCodes: readonly string[];
};

export function resolveLanguage({ storedChoice, deviceLanguageCodes, supportedCodes }: LanguageResolution): string {
  if (storedChoice && storedChoice !== "system" && supportedCodes.includes(storedChoice)) return storedChoice;
  for (const tag of deviceLanguageCodes) {
    const base = tag.trim().toLowerCase().split(/[-_]/)[0];
    if (supportedCodes.includes(base)) return base;
  }
  return defaultLanguage;
}
