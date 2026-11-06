import { getEnabledLanguages, getSupportedLanguageCodes, languages } from "./languages";
import { resolveLanguage } from "./resolveLanguage";

const supportedCodes = getSupportedLanguageCodes();
const resolve = (storedChoice: string | undefined, deviceLanguageCodes: string[]) =>
  resolveLanguage({ storedChoice, deviceLanguageCodes, supportedCodes });

it("derives enabled languages from the registry", () => {
  expect(getEnabledLanguages().map(({ nativeName }) => nativeName)).toEqual(languages.filter(({ enabled }) => enabled).map(({ nativeName }) => nativeName));
  expect(getSupportedLanguageCodes()).toEqual(languages.filter((language) => language.enabled).map(({ code }) => code));
});

it.each([
  ["fi", ["sv"], "fi"],
  ["ko", ["sv"], "sv"],
  ["de", ["sv"], "de"],
  ["system", ["fi"], "fi"],
  [undefined, ["ko", "sv"], "sv"],
  [undefined, ["de-DE"], "de"],
  [undefined, ["fi-FI"], "fi"],
  [undefined, ["fi-SE"], "fi"],
  [undefined, ["sv-SE"], "sv"],
  [undefined, ["SV-se"], "sv"],
  [undefined, ["ko"], "en"],
  [undefined, [], "en"],
  [undefined, ["en-FI", "fi-FI"], "en"],
  ["system", ["ko", "fi-FI"], "fi"]
])("resolves %s with device languages %j to %s", (stored, device, expected) => {
  expect(resolve(stored, device)).toBe(expected);
});

it.each([[], ["ko"], ["fi-FI"], ["de", "sv-SE"]])("treats system and missing preference identically for %j", (...device) => {
  expect(resolve("system", device)).toBe(resolve(undefined, device));
});
