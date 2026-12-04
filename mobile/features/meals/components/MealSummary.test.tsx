import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useEffect } from "react";
import { Text as NativeText } from "react-native";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { createDemoMeals } from "../../../fixtures/meals";
import { useMealFlow, type MealFlow } from "../hooks/useMealFlow";
import { MealEditor } from "./MealEditor";
import { MealSummary } from "./MealSummary";
import { MealImages } from "../../images/components/MealImages";
import { MealTestProvider, settleMeals, resetMockMeals } from "../__fixtures__/render";

jest.mock("../../../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../../images/components/MealImages", () => ({ MealImages: jest.fn(() => null) }));
let renderer: ReactTestRenderer, model: MealFlow;
function Body({ editor = false, real = false }: { editor?: boolean; real?: boolean }) { const current = useMealFlow("summary-test", jest.fn()); useEffect(() => { model = current; }); return editor ? <MealEditor model={current} /> : <MealSummary model={real ? { ...current, isMockMode: false } : current} />; }
function Harness({ editor = false, real = false }: { editor?: boolean; real?: boolean }) { return <MealTestProvider><Body editor={editor} real={real} /></MealTestProvider>; }
const text = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
async function mount(editor = false) { await act(async () => { renderer = create(<Harness editor={editor} />); }); await settleMeals(); }
beforeEach(() => resetMockMeals());
afterEach(() => act(() => renderer?.unmount()));

it("shows the same empty symptom status for unanswered and explicit none", async () => {
  await mount(); act(() => model.review());
  expect(text()).toContain("No symptoms registered");
  act(() => model.updateDraft({ symptomsAnswer: "none" }));
  expect(text()).toContain("No symptoms registered");
});
it("lets meal editors add and remove symptoms and shows only selected symptoms in the summary", async () => {
  await mount(true);
  const meal = { ...createDemoMeals()[0], symptoms: [], symptomsAnswer: "unanswered" as const };
  act(() => { model.editSaved(meal); model.setAdvanced(true); });
  const press = (label: string) => {
    const control = renderer.root.findAllByType(PrimaryButton).find(node => node.props.label === label)
      ?? renderer.root.find(node => node.props.accessibilityLabel === label && typeof node.props.onPress === "function" && typeof node.type !== "string");
    act(() => control.props.onPress());
  };
  expect(text()).toContain("No symptoms registered");
  press("Add symptoms");
  expect(text()).toContain("Bloating"); expect(text()).toContain("Fatigue");
  press("Fatigue");
  press("Done");
  press("Edit symptoms");
  press("Fatigue");
  press("Done");
  expect(text()).toContain("No symptoms registered");
  expect(model.session.draft.symptomsAnswer).toBe("none");
  press("Add symptoms");
  press("Bloating");
  press("Done");
  act(() => { model.review(); renderer.update(<Harness />); });
  expect(text()).toContain("Bloating"); expect(text()).not.toContain("Fatigue"); expect(text()).not.toContain("No symptoms registered");
  expect(renderer.root.findAll(node => node.props.accessibilityRole === "checkbox")).toHaveLength(0);
});
it("shows frozen saved symptoms and nutrition rather than the current draft", async () => {
  await mount(); const meal = createDemoMeals()[0];
  meal.symptoms = [{ symptomCode: "fatigue", labelSnapshot: { en: "Fatigue at the time" }, vocabularyVersion: "old" }];
  meal.nutrition.macroSplit.items[0].grams = "999.5";
  act(() => model.setSymptoms(["bloating"])); act(() => model.viewSaved(meal));
  expect(text()).toContain("Fatigue at the time"); expect(text()).not.toContain("Bloating");
  expect(model.totals.carbs).toBe("999.5");
});
it("renders the service energy value when enabled and never invents a GI score", async () => {
  await mount(); act(() => model.reuse(createDemoMeals()[0])); act(() => model.review()); await settleMeals();
  expect(text()).not.toContain("Energy from the selected food nutrient data.");
  await act(async () => { await model.toggleCalories(); }); await settleMeals();
  expect(model.session.showCalories).toBe(true);
  expect(text()).toContain("Energy from the selected food nutrient data.");
  expect(text()).toContain("Not available"); expect(text()).not.toContain("Moderate (demo)");
  expect(renderer.root.findAll(node => typeof node.props.accessibilityLabel === "string" && node.props.accessibilityLabel.startsWith("Energy:")).length).toBeGreaterThan(0);
});
it("leaves unknown custom-food energy unavailable", async () => {
  await mount(); act(() => model.changeMetadata("name", "Soup lunch")); act(() => model.setCustomName("Unknown soup"));
  await act(async () => { await model.addCustom(); }); act(() => model.addPortion()); act(() => model.review());
  await act(async () => { await model.toggleCalories(); }); await settleMeals();
  expect(text()).toContain("Energy is unavailable because one or more ingredients have unknown nutrients.");
  expect(text()).not.toContain("Energy from the selected food nutrient data."); expect(model.totals.calories).toBeNull();
});

it("keeps zero-denominator macro percentages unavailable instead of displaying zero percent", async () => {
  await mount(); const meal = createDemoMeals()[0];
  meal.nutrition.macroSplit.items = meal.nutrition.macroSplit.items.map(row => ({ ...row, grams: "0", knownSubtotalGrams: "0", percent: null }));
  meal.nutrition.macroSplit.denominatorGrams = "0";
  act(() => model.viewSaved(meal));
  expect(text()).toContain("—"); expect(text()).not.toContain("0.0%");
});

it("passes only the displayed meal's images to protected rendering and omits them in mock mode", async () => {
  await mount();
  const [first, second] = createDemoMeals();
  first.imageIds = ["first-photo", "second-photo"];
  second.imageIds = ["another-meal-photo"];
  act(() => model.viewSaved(first));
  expect(renderer.root.findAllByType(MealImages)).toHaveLength(0);
  act(() => renderer.update(<Harness real />));
  expect(renderer.root.findByType(MealImages).props.imageIds).toEqual(first.imageIds);
  act(() => model.viewSaved(second));
  expect(renderer.root.findByType(MealImages).props.imageIds).toEqual(second.imageIds);
  act(() => model.viewSaved({ ...second, imageIds: [] }));
  expect(renderer.root.findAllByType(MealImages)).toHaveLength(0);
});
