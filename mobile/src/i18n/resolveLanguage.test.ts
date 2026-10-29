import { getEnabledLanguages, getSupportedLanguageCodes, languages } from "./languages";
import { resolveLanguage } from "./resolveLanguage";

const supportedCodes = languages.slice(0, 3).map(({ code }) => code);
const resolve = (storedChoice: string | undefined, deviceLanguageCodes: string[]) =>
  resolveLanguage({ storedChoice, deviceLanguageCodes, supportedCodes });

it("derives enabled languages from the registry", () => {
  expect(getEnabledLanguages().map(({ nativeName }) => nativeName)).toEqual(languages.filter(({ enabled }) => enabled).map(({ nativeName }) => nativeName));
  expect(getSupportedLanguageCodes()).toEqual(languages.filter((language) => language.enabled).map(({ code }) => code));
});

it.each([
  ["fi", ["sv"], "fi"],
  ["de", ["sv"], "sv"],
  ["system", ["fi"], "fi"],
  [undefined, ["de", "sv"], "sv"],
  [undefined, ["fi-FI"], "fi"],
  [undefined, ["fi-SE"], "fi"],
  [undefined, ["sv-SE"], "sv"],
  [undefined, ["SV-se"], "sv"],
  [undefined, ["ko", "de"], "en"],
  [undefined, [], "en"],
  [undefined, ["en-FI", "fi-FI"], "en"],
  ["system", ["de", "fi-FI"], "fi"]
])("resolves %s with device languages %j to %s", (stored, device, expected) => {
  expect(resolve(stored, device)).toBe(expected);
});

it.each([[], ["ko"], ["fi-FI"], ["de", "sv-SE"]])("treats system and missing preference identically for %j", (...device) => {
  expect(resolve("system", device)).toBe(resolve(undefined, device));
});
