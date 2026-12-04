import fs from "node:fs";
import path from "node:path";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText, TextInput } from "react-native";
import { PrimaryButton } from "../components/PrimaryButton";
import i18n, { registerLanguageResources } from "../src/i18n";
import { useMealFlow, type MealFlow } from "../features/meals/hooks/useMealFlow";
import { MealTestProvider, resetMockMeals, settleMeals } from "../features/meals/__fixtures__/render";
import { LogMeal } from "../features/meals/components/LogMeal";
import { ConfirmPhotoMeal, PhotoMeal } from "../features/meals/components/PhotoMeal";
import { IngredientPortion } from "../features/meals/components/ManualMeal";
import { MealEditor } from "../features/meals/components/MealEditor";

jest.mock("../features/meals/services/mealPhotos", () => jest.requireActual("../features/meals/__fixtures__/mealPhotos"));

jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

let renderer: ReactTestRenderer, model: MealFlow;
function Body() {
  model = useMealFlow("meal-language-test");
  if (model.step === "photo") return <PhotoMeal model={model} />;
  if (model.step === "photo-confirm") return <ConfirmPhotoMeal model={model} />;
  if (model.step === "portion") return <IngredientPortion model={model} />;
  if (model.step === "editor") return <MealEditor model={model} />;
  return <LogMeal model={model} />;
}
const texts = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
const catalog = (language: string, namespace: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), "src/i18n/locales", language, `${namespace}.json`), "utf8"));
beforeEach(() => resetMockMeals());
afterEach(async () => {
  act(() => renderer?.unmount());
  await i18n.changeLanguage("en");
  for (const language of ["fi", "sv", "de"]) i18n.removeResourceBundle(language, "meals");
});

it.each(["fi", "sv", "de"])("renders %s meal fields, errors, portions and photo confirmation from the meal namespace", async language => {
  const meals = catalog(language, "meals");
  registerLanguageResources(language, { meals });
  await i18n.changeLanguage(language);
  await act(async () => { renderer = create(<MealTestProvider><Body /></MealTestProvider>); }); await settleMeals();
  expect(catalog(language, "today")).not.toHaveProperty("meal");
  expect(texts()).toContain(meals.entry.heading);
  expect(renderer.root.findAllByType(TextInput).some(node => node.props.accessibilityLabel === meals.form.name.label)).toBe(true);
  expect(texts()).not.toContain("Meal name");
  act(() => model.beginLogging("search"));
  expect(texts()).toContain(meals.form.name.required);
  act(() => { model.changeMetadata("name", "Lunch"); model.go("editor"); model.setAdvanced(true); });
  expect(texts()).toContain(meals.symptoms.empty);
  const addSymptoms = renderer.root.findAllByType(PrimaryButton).find(button => button.props.label === meals.symptoms.addAction);
  if (!addSymptoms) throw new Error("Add symptoms button is missing");
  act(() => addSymptoms.props.onPress());
  expect(texts()).toContain(meals.symptoms.labels.bloating);
  expect(texts()).not.toContain("Bloating");
  act(() => model.go("photo"));
  await act(async () => { await model.choosePhoto(); });
  act(() => model.preparePhotoReview());
  expect(texts()).toContain(meals.photo.confirmation.title);
  expect(texts()).toContain(meals.photo.confirmation.descriptionLabel);
  act(() => model.setPhotoDescription(""));
  expect(texts()).toContain(meals.photo.confirmation.required);
  act(() => model.requestRetakePhoto());
  expect(texts()).toContain(meals.photo.retake.choiceHint);
  expect(texts()).toContain(meals.photo.retake.reanalyseAction);
  expect(texts()).toContain(meals.photo.retake.replaceAction);
  act(() => model.retakePhoto(false));
  expect(texts()).toContain(meals.photo.retake.replaceHint);
  await act(async () => { await model.takePhoto(); });
  act(() => model.openFood(model.results[0]));
  expect(texts()).toContain(meals.portion.question);
  act(() => model.setAmount("0"));
  expect(texts()).toContain(meals.portion.invalid);
});

it("keeps every user-facing meal string translated, allowing shared words, units and numeric formats", () => {
  function flatten(value: Record<string, unknown>, prefix = ""): Record<string, string> {
    return Object.fromEntries(Object.entries(value).flatMap(([key, text]) => typeof text === "string"
      ? [[prefix + key, text]] : Object.entries(flatten(text as Record<string, unknown>, prefix + key + "."))));
  }
  const english = flatten(catalog("en", "meals"));
  const shared = new Set(["portion.definitionWeight", "portion.gramsValue", "nutrition.macros.value", "nutrition.macros.unit", "nutrition.energy.kcalUnit", "nutrition.gi.value", "portion.amountValue"]);
  for (const language of ["fi", "sv", "de"]) {
    const translated = flatten(catalog(language, "meals"));
    expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
    const unchanged = Object.keys(english).filter(key => translated[key] === english[key] && !shared.has(key));
    expect(unchanged.sort()).toEqual(language === "sv" ? ["form.type.options.lunch", "nutrition.macros.protein"] : []);
  }
});
