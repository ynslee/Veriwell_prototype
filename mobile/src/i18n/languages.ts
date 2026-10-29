export type LanguageDirection = "ltr" | "rtl";

// Keep production availability here. Development fixtures are opt-in metadata,
// so consumers never need their own list of language codes.
export const languages = [
  { code: "en", nativeName: "English", direction: "ltr", enabled: true, developmentFixture: false },
  { code: "fi", nativeName: "Suomi", direction: "ltr", enabled: false, developmentFixture: true },
  { code: "sv", nativeName: "Svenska", direction: "ltr", enabled: false, developmentFixture: false },
  { code: "de", nativeName: "Deutsch", direction: "ltr", enabled: false, developmentFixture: false },
  { code: "ko", nativeName: "한국어", direction: "ltr", enabled: false, developmentFixture: false },
] as const;

export type LanguageCode = (typeof languages)[number]["code"];
export type LanguagePreference = LanguageCode | "system";
export const defaultLanguage = languages[0].code;

export function getEnabledLanguages(development = false) {
  return languages.filter((language) => language.enabled || (development && language.developmentFixture));
}

export function getSupportedLanguageCodes(development = false): string[] {
  return getEnabledLanguages(development).map(({ code }) => code);
}

export function getLanguage(code: string) {
  return languages.find((language) => language.code === code);
}

export function getLanguageDirection(code: string): LanguageDirection {
  return getLanguage(code)?.direction ?? languages[0].direction;
}
