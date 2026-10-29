export type LanguageDirection = "ltr" | "rtl";

// Runtime, tooling and native configuration derive availability from this list.
export const languages = [
  { code: "en", nativeName: "English", direction: "ltr", enabled: true },
  { code: "fi", nativeName: "Suomi", direction: "ltr", enabled: true },
  { code: "sv", nativeName: "Svenska", direction: "ltr", enabled: true },
  { code: "de", nativeName: "Deutsch", direction: "ltr", enabled: false },
  { code: "ko", nativeName: "한국어", direction: "ltr", enabled: false },
] as const;

export type LanguageCode = (typeof languages)[number]["code"];
export type LanguagePreference = LanguageCode | "system";
export const defaultLanguage = languages[0].code;

export function getEnabledLanguages() {
  return languages.filter((language) => language.enabled);
}

export function getSupportedLanguageCodes(): string[] {
  return getEnabledLanguages().map(({ code }) => code);
}

export function getLanguage(code: string) {
  return languages.find((language) => language.code === code);
}

export function getLanguageDirection(code: string): LanguageDirection {
  return getLanguage(code)?.direction ?? languages[0].direction;
}
