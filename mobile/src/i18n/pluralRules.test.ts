import { languages } from "./languages";

const nativePluralRules = Object.getOwnPropertyDescriptor(Intl, "PluralRules")!;
const NativePluralRules = Intl.PluralRules;

beforeEach(() => {
  Object.defineProperty(Intl, "PluralRules", { ...nativePluralRules, value: undefined });
});
afterEach(() => {
  Object.defineProperty(Intl, "PluralRules", nativePluralRules);
});

it("installs plural rules before i18next initializes on runtimes without them", async () => {
  let engine!: typeof import("./index");
  let presentation!: typeof import("../../features/trends/services/trendsComparisonPresentation");
  jest.isolateModules(() => {
    engine = jest.requireActual("./index");
    presentation = jest.requireActual("../../features/trends/services/trendsComparisonPresentation");
  });
  await engine.initializeI18n("en");
  expect(presentation.getRecordingPeriodSummary(1, 1)).toBe("1 reading across 1 recording day.");
  expect(presentation.getRecordingPeriodSummary(2, 2, "115 mg/dL")).toBe("Previous period: 115 mg/dL · 2 readings across 2 recording days.");

  engine.registerLanguageResources("de", {
    trends: { average: { currentOneDay_one: "{{count}} Messung an {{days}} Tag.", currentOtherDays_other: "{{count}} Messungen an {{days}} Tagen." } }
  });
  await engine.default.changeLanguage("de");
  expect(presentation.getRecordingPeriodSummary(1, 1)).toBe("1 Messung an 1 Tag.");
  expect(presentation.getRecordingPeriodSummary(2, 2)).toBe("2 Messungen an 2 Tagen.");
});

it("provides each registered language's plural rules and all six Arabic categories", () => {
  jest.isolateModules(() => { jest.requireActual("./index"); });
  for (const { code } of languages) {
    const expected = new NativePluralRules(code);
    const actual = new Intl.PluralRules(code);
    for (const count of [0, 1, 2, 3, 5, 11, 21, 101, 0.1, 1.5]) {
      expect(actual.select(count)).toBe(expected.select(count));
    }
  }
  const arabic = new Intl.PluralRules("ar");
  expect([0, 1, 2, 3, 11, 100].map((count) => arabic.select(count))).toEqual(["zero", "one", "two", "few", "many", "other"]);
});
