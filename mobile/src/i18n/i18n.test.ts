import { t } from "i18next";
import i18n, { resources } from "./index";
import { formatList, formatNumber } from "./format";
import { getGlucoseContextLabels } from "../../features/glucose/services/glucose";
import { glucoseTagNameSchema } from "../../features/glucose/schemas/glucoseTag";
import { getRecordingPeriodSummary } from "../../features/trends/services/trendsComparisonPresentation";
import { formatDayLabel, isToday } from "../../utils/date";

afterEach(async () => {
  await i18n.changeLanguage("en");
  i18n.removeResourceBundle("test", "glucose");
  i18n.removeResourceBundle("test", "common");
});

it("initializes synchronously with only bundled English namespaces", () => {
  expect(i18n.isInitialized).toBe(true);
  expect(i18n.language).toBe("en");
  expect(i18n.options.defaultNS).toBe("common");
  expect(i18n.options.fallbackLng).toEqual(["en"]);
  expect(i18n.options.interpolation?.escapeValue).toBe(false);
  expect(Object.keys(i18n.store.data)).toEqual(["en"]);
  expect(Object.keys(resources)).toHaveLength(11);
  expect(resources).toHaveProperty("meals.form.name.label", "Meal name");
  expect(resources.today).not.toHaveProperty("meal");
  expect(t("meals:form.name.label")).toBe("Meal name");
  expect(i18n.services.backendConnector.backend).toBeFalsy();
});

it.each([
  [0, "0 matches", "0 tags selected"],
  [1, "1 match", "1 tag selected"],
  [2, "2 matches", "2 tags selected"]
])("selects English plural forms for %i tags", (count, matches, selected) => {
  expect(t("glucose:tags.matches", { count })).toBe(matches);
  expect(t("glucose:tags.selected", { count })).toBe(selected);
});

it.each([
  [1, 1, "1 reading across 1 recording day."],
  [2, 1, "2 readings across 1 recording day."],
  [1, 2, "1 reading across 2 recording days."],
  [2, 2, "2 readings across 2 recording days."]
])("preserves full sentences with %i readings over %i days", (count, days, sentence) => {
  expect(getRecordingPeriodSummary(count, days)).toBe(sentence);
  expect(getRecordingPeriodSummary(count, days, "115 mg/dL")).toBe(`Previous period: 115 mg/dL · ${sentence}`);
});

it("resolves label maps and existing validation schemas at call time", async () => {
  i18n.addResourceBundle("test", "glucose", {
    contexts: { fastingLabel: "Translated context" },
    tags: { requiredNameError: "Translated validation" }
  });
  await i18n.changeLanguage("test");
  expect(getGlucoseContextLabels().fasting).toBe("Translated context");
  const result = glucoseTagNameSchema.safeParse("");
  expect(result.success).toBe(false);
  if (!result.success) expect(result.error.issues[0].message).toBe("Translated validation");
});

it("keeps calendar-day filtering independent of the displayed label", async () => {
  i18n.addResourceBundle("test", "common", { dates: { todayLabel: "Translated today" } });
  await i18n.changeLanguage("test");
  const now = new Date().toISOString();
  expect(formatDayLabel(now)).toBe("Translated today");
  expect(isToday(now)).toBe(true);
});

it("preserves punctuation, user text, list separators and English numeric output", () => {
  expect(t("glucose:tags.creatingMessage", { name: "A & B" })).toBe("You are creating “A & B”.");
  expect(formatList([])).toBe("");
  expect(formatList(["A", "B", "C"])).toBe("A, B, C");
  expect(formatNumber(6842)).toBe("6,842");
  expect(formatNumber(0.7, { style: "percent", maximumFractionDigits: 0 })).toBe("70%");
});
