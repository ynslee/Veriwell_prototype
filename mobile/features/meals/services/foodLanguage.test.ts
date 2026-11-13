import { foodLocale, foodName, localizeFood } from "./foodLanguage";
import { demoFoods } from "../../../fixtures/meals";

it.each([["fi-FI", "fi"], ["SV_se", "sv"], ["en-GB", "en"], ["de-DE", "en"], [undefined, "en"]])("uses a supported food locale for %s", (language, expected) => {
  expect(foodLocale(language)).toBe(expected);
});

it("uses English when a requested translation is absent or blank", () => {
  const food = { name: "Imported Finnish name", localizedNames: { sv: "  ", en: "English name" } };
  expect(foodName(food, "fi")).toBe("English name");
  expect(foodName(food, "sv")).toBe("English name");
  expect(foodName(food, "de")).toBe("English name");
});

it("retains user-entered names and the original name if no translations exist", () => {
  expect(foodName({ name: "My soup", localizedNames: {} }, "sv")).toBe("My soup");
});

it("changes only the display name without mutating source data or nutrition", () => {
  const food = demoFoods[0], original = JSON.stringify(food);
  const localized = localizeFood(food, "fi");
  expect(localized.name).toBe("Täysjyväriisi, keitetty");
  expect(localized.nutrients).toBe(food.nutrients);
  expect(localized.sourceRecordId).toBe(food.sourceRecordId);
  expect(JSON.stringify(food)).toBe(original);
});
