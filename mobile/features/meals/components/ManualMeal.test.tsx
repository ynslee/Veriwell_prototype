import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { ScrollView, Text as NativeText, TextInput } from "react-native";
import { demoFoods } from "../../../fixtures/meals";
import { useMealFlow, type MealFlow } from "../hooks/useMealFlow";
import { IngredientPortion, ManualMeal } from "./ManualMeal";
import { MealSummary } from "./MealSummary";
import { LogMeal } from "./LogMeal";
import { MealTestProvider, settleMeals, resetMockMeals } from "../__fixtures__/render";
import { PrimaryButton } from "../../../components/PrimaryButton";
import i18n from "../../../src/i18n";

jest.mock("../../../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

let model: MealFlow;
let renderer: ReactTestRenderer;
function Harness({ startAtLog = false }: { startAtLog?: boolean }) {
  return <MealTestProvider><Body startAtLog={startAtLog} /></MealTestProvider>;
}
function Body({ startAtLog = false }: { startAtLog?: boolean }) {
  const current = useMealFlow("manual-test", jest.fn());
  useEffect(() => { model = current; });
  return startAtLog && current.step === "log" ? <LogMeal model={current} />
    : current.step === "portion" ? <IngredientPortion model={current} />
    : current.step === "summary" ? <MealSummary model={current} /> : <ManualMeal model={current} />;
}
function press(label: string) {
  const target = renderer.root.findAll(node => (node.props.accessibilityLabel === label || node.props.label === label) && typeof node.props.onPress === "function")[0];
  act(() => target.props.onPress());
}
const texts = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
beforeEach(() => resetMockMeals());
afterEach(async () => { act(() => renderer?.unmount()); await i18n.changeLanguage("en"); });

it("opens new meals with no meal type selected", async () => {
  await act(async () => { renderer = create(<Harness startAtLog />); }); await settleMeals();
  const selectedTypes = () => renderer.root.findAll(node => node.props.accessibilityRole === "radio"
    && typeof node.props.onPress === "function" && node.props.accessibilityState?.checked);

  expect(selectedTypes()).toHaveLength(0);
  press("Lunch");
  expect(selectedTypes().map(node => node.props.accessibilityLabel)).toContain("Lunch");

  act(() => model.startNew());
  expect(selectedTypes()).toHaveLength(0);
});

it.each([
  ["Log manually", "search"],
  ["Add a photo", "photo"]
])("requires a meal name before %s, focuses it, then continues", async (label, nextStep) => {
  await act(async () => { renderer = create(<Harness startAtLog />); }); await settleMeals();
  const focus = jest.fn();
  const scrollTo = jest.fn();
  Object.defineProperty(model.mealNameRef, "current", { value: { focus }, writable: true });
  Object.defineProperty(model.scrollViewRef, "current", { value: { scrollTo }, writable: true });
  expect(texts()).not.toContain("Please fill in the meal name.");
  const button = renderer.root.findAllByType(PrimaryButton).find(node => node.props.label === label)!;
  expect(button.props.disabled).not.toBe(true);
  act(() => button.props.onPress());
  expect(model.step).toBe("log");
  expect(texts()).toContain("Please fill in the meal name.");
  expect(focus).toHaveBeenCalledTimes(1);
  expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  act(() => model.changeMetadata("name", "   "));
  press(label);
  expect(model.step).toBe("log");
  act(() => model.changeMetadata("name", "Rice lunch"));
  expect(texts()).not.toContain("Please fill in the meal name.");
  press(label);
  expect(model.step).toBe(nextStep);
});

it("saves the date and time selected in Log Meal", async () => {
  await act(async () => { renderer = create(<Harness startAtLog />); });
  await settleMeals();
  const input = (label: string) => renderer.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === label)!;
  act(() => input("Meal name").props.onChangeText("Rice lunch"));
  act(() => input("Date").props.onChangeText("31-02-2000"));
  expect(texts()).not.toContain("Enter a real calendar date with a valid month and day.");
  act(() => input("Date").props.onBlur());
  expect(texts()).toContain("Enter a real calendar date with a valid month and day.");
  act(() => input("Date").props.onChangeText("12-06-2000"));
  expect(texts()).toContain("To log a meal from more than five years ago, please contact our support team");
  press("Log manually");
  expect(model.step).toBe("log");
  act(() => input("Date").props.onChangeText("12-06-2025"));
  act(() => input("Time").props.onChangeText("99:99"));
  press("Log manually");
  expect(model.step).toBe("log");
  expect(texts()).toContain("Enter a valid time with hours and minutes.");

  press("Choose date");
  press("Previous month");
  press("Choose date 14-05-2025");
  expect(input("Date").props.value).toBe("14-05-2025");

  press("Choose time");
  press("Hour 9");
  press("Minute 35");
  press("Confirm time");
  expect(input("Time").props.value).toBe("09:35");
  expect(texts()).not.toContain("Enter a valid time with hours and minutes.");

  press("Choose time");
  press("Hour 6");
  press("Close picker");
  expect(input("Time").props.value).toBe("09:35");

  press("Log manually");
  press("Add Brown rice, cooked");
  press("Add to meal");
  press("Review meal");
  await act(async () => { await model.save(); });
  expect(model.viewed?.loggedAt).toBe(new Date(2025, 4, 14, 9, 35).toISOString());
});

it("offers prepared and raw foods, searches the catalog, and asks for a query on clearing", async () => {
  await act(async () => { renderer = create(<Harness />); }); await settleMeals();
  expect(model.results.map(food => food.name)).toEqual(["Brown rice, cooked", "White rice, cooked", "Basmati rice, cooked", "Brown rice, raw"]);
  const search = renderer.root.findByType(TextInput);
  await act(async () => { search.props.onChangeText("CHICKEN"); }); await settleMeals();
  expect(model.results.map(food => food.name)).toEqual(["Chicken breast"]);
  await act(async () => { search.props.onChangeText("rice"); }); await settleMeals();
  expect(model.results).toHaveLength(4);
  await act(async () => { search.props.onChangeText(""); }); await settleMeals();
  expect(model.results).toHaveLength(0); expect(model.searchNeedsQuery).toBe(true);
});

it("keeps all results scrollable in a viewport sized to the first three rows", async () => {
  await act(async () => { renderer = create(<Harness />); }); await settleMeals();
  const thirdResult = renderer.root.findAll(node => node.props.accessibilityLabel === "Add Basmati rice, cooked"
    && typeof node.props.onLayout === "function")[0];
  const list = () => renderer.root.findAllByType(ScrollView).find(node => node.props.testID === "ingredient-search-results")!;
  act(() => {
    thirdResult.props.onLayout({ nativeEvent: { layout: { y: 120, height: 65 } } });
    list().props.onContentSizeChange(300, 240);
  });
  expect(list().props.style).toEqual({ maxHeight: 185 });
  expect(list().props.scrollEnabled).toBe(true);
  expect(renderer.root.findAllByProps({ testID: "ingredient-results-scrollbar" }).length).toBeGreaterThan(0);
  expect(texts()).toContain("Brown rice, raw");

  act(() => model.setQuery("chicken")); await settleMeals();
  expect(list().props.scrollEnabled).toBe(false);
  expect(renderer.root.findAllByProps({ testID: "ingredient-results-scrollbar" })).toHaveLength(0);
});

it("adds servings, changes preparation, edits a portion and reviews without mutating fixtures", async () => {
  const original = JSON.stringify(demoFoods);
  await act(async () => { renderer = create(<Harness />); }); await settleMeals();
  act(() => { model.changeMetadata("name", "Rice lunch"); model.go("search"); });
  press("Add Brown rice, cooked");
  press("Serving");
  expect(model.amount).toBe("1");
  act(() => renderer.root.findByType(TextInput).props.onChangeText("2"));
  expect(model.grams).toBe(300);
  press("Change cooking method");
  press("Raw"); await settleMeals();
  press("Use Brown rice, raw");
  press("Add to meal");
  expect(model.step).toBe("search");
  expect(model.session.draft.ingredients[0]).toMatchObject({ grams: 300, method: "raw", source: "manual" });
  const id = model.session.draft.ingredients[0].id;
  await act(async () => { await model.openIngredient(model.session.draft.ingredients[0]); });
  press("Grams (g)");
  act(() => renderer.root.findByType(TextInput).props.onChangeText("200"));
  press("Update ingredient");
  expect(model.session.draft.ingredients).toHaveLength(1);
  expect(model.session.draft.ingredients[0]).toMatchObject({ id, grams: 200, method: "raw" });
  press("Review meal");
  expect(model.step).toBe("summary");
  expect(texts()).toContain("Brown rice, raw");
  expect(JSON.stringify(demoFoods)).toBe(original);
});

it("applies cooking methods to custom ingredients without replacing the food or portion", async () => {
  await act(async () => { renderer = create(<Harness />); }); await settleMeals();
  act(() => { model.changeMetadata("name", "Lunch"); model.setCustomName("My ingredient"); });
  await act(async () => { await model.addCustom(); });
  const sourceRecordId = model.food?.sourceRecordId;
  expect(sourceRecordId).toBeTruthy();
  act(() => model.setAmount("125"));

  press("Change cooking method");
  press("Grilled");
  expect(model.preparationMethod).toBeNull();
  expect(texts()).toContain("Grilled");
  expect(renderer.root.findAll(node => node.props.accessibilityLabel === "Grilled" && node.props.accessibilityRole === "radio")).toHaveLength(0);
  press("Add to meal");
  expect(model.session.draft.ingredients[0]).toMatchObject({ method: "grilled", grams: 125 });
  await act(async () => { await model.save(); });
  const saved = model.viewed!;
  expect(saved.ingredients[0]).toMatchObject({ cookingMethod: "grilled", sourceRecordId, origin: "custom" });

  act(() => model.editSaved(saved));
  await act(async () => { await model.openIngredient(model.session.draft.ingredients[0]); });
  press("Change cooking method");
  press("Baked");
  expect(model.preparationMethod).toBeNull();
  press("Update ingredient");
  expect(model.session.draft.ingredients[0]).toMatchObject({ method: "baked", grams: 125 });
  await act(async () => { await model.save(); });
  expect(model.viewed!.ingredients[0]).toMatchObject({ cookingMethod: "baked", sourceRecordId, origin: "custom" });
});

it("blocks invalid portions and cancels without adding an ingredient", async () => {
  await act(async () => { renderer = create(<Harness />); }); await settleMeals();
  act(() => model.go("search"));
  press("Add White rice, cooked");
  act(() => renderer.root.findByType(TextInput).props.onChangeText("0"));
  expect(model.grams).toBeNull();
  expect(texts()).toContain("Enter a positive amount of up to 10,000 in the selected unit.");
  act(() => model.addPortion());
  expect(model.session.draft.ingredients).toEqual([]);
  press("Back to ingredients");
  expect(model.step).toBe("search");
  expect(model.session.draft.ingredients).toEqual([]);
});

it("searches and displays translated mock foods and switches an open food to English for German", async () => {
  await i18n.changeLanguage("fi-FI");
  await act(async () => { renderer = create(<Harness />); });
  act(() => model.setQuery("riisi")); await settleMeals();
  expect(model.results).toHaveLength(4);
  expect(texts()).toContain("Täysjyväriisi, keitetty");
  act(() => { model.changeMetadata("name", "Lunch"); model.openFood(model.results[0]); });
  expect(texts()).toContain("Täysjyväriisi, keitetty");
  await act(async () => { await i18n.changeLanguage("sv-SE"); }); await settleMeals();
  expect(texts()).toContain("Fullkornsris, kokt");
  act(() => model.addPortion());
  expect(texts()).toContain("Fullkornsris, kokt");
  await act(async () => { await i18n.changeLanguage("de-DE"); }); await settleMeals();
  expect(texts()).toContain("Brown rice, cooked");
  act(() => model.review());
  expect(texts()).toContain("Brown rice, cooked");
});

it("keeps the portion count when changing size and uses the chosen mass in the meal", async () => {
  await act(async () => { renderer = create(<Harness />); }); await settleMeals();
  act(() => { model.changeMetadata("name", "Rice lunch"); model.openFood(model.results[0]); });
  act(() => model.setAmount("2"));
  press("Large");
  expect(model.amount).toBe("2"); expect(model.grams).toBe(500);
  press("Small");
  expect(model.amount).toBe("2"); expect(model.grams).toBe(200);
  act(() => model.addPortion());
  expect(model.session.draft.ingredients[0]).toMatchObject({ grams: 200, portion: { kind: "defined", definitionId: "10000000-0000-4000-8000-000000011001", quantity: "2" } });
});
