import { getLocales } from "expo-localization";
import { readDeviceLanguageCodes } from "./deviceLocales";

jest.mock("expo-localization", () => ({ getLocales: jest.fn() }));

it("reads ordered language preferences without using countries or regions", () => {
  jest.mocked(getLocales).mockReturnValue([
    { languageCode: "en", languageTag: "en-FI", regionCode: "FI" },
    { languageCode: null, languageTag: "fi-SE", regionCode: "SE" }
  ] as unknown as ReturnType<typeof getLocales>);
  expect(readDeviceLanguageCodes()).toEqual(["en", "fi-SE"]);
});
