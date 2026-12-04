import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText, TextInput } from "react-native";
import { PrimaryButton } from "../../components/PrimaryButton";
import { LogMeal } from "./components/LogMeal";
import { IngredientPortion, ManualMeal } from "./components/ManualMeal";
import { PhotoMeal, ConfirmPhotoMeal, PhotoReview } from "./components/PhotoMeal";
import { MealSummary, SavedMeals } from "./components/MealSummary";
import { useMealFlow, type MealFlow } from "./hooks/useMealFlow";
import { createMockMealService } from "./services/mockMealService";
import { MealTestProvider, settleMeals, resetMockMeals } from "./__fixtures__/render";

jest.mock("./services/mealPhotos", () => jest.requireActual("./__fixtures__/mealPhotos"));

jest.mock("../../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

let model: MealFlow;
let renderer: ReactTestRenderer;
const service = createMockMealService("symptom-flow");
function Harness() { return <MealTestProvider><Body /></MealTestProvider>; }
function Body() {
  const current = useMealFlow("symptom-flow", jest.fn());
  useEffect(() => { model = current; });
  switch (current.step) {
    case "search": return <ManualMeal model={current} />;
    case "portion": return <IngredientPortion model={current} />;
    case "photo": return <PhotoMeal model={current} />;
    case "photo-confirm": return <ConfirmPhotoMeal model={current} />;
    case "analysis": return <PhotoReview model={current} />;
    case "summary": return <MealSummary model={current} />;
    case "saved": return <SavedMeals model={current} />;
    default: return <LogMeal model={current} />;
  }
}
function control(label: string) {
  return renderer.root.findAll(node => node.props.accessibilityLabel === label
    && typeof node.props.onPress === "function")[0]
    ?? renderer.root.findAllByType(PrimaryButton).find(node => node.props.label === label)
    ?? renderer.root.findAll(node => typeof node.props.onPress === "function"
      && node.findAllByType(NativeText).some(text => text.props.children === label))[0];
}
function press(label: string) { act(() => control(label).props.onPress()); }
function searchSymptoms(query: string) {
  const search = renderer.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === "Search symptoms");
  if (!search) throw new Error("Symptom search field is missing");
  act(() => search.props.onChangeText(query));
}
const text = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
beforeEach(() => resetMockMeals());
afterEach(() => act(() => renderer?.unmount()));

it.each(["manual", "AI"])("selects symptoms in the %s flow and saves only confirmed choices", async flow => {
  await act(async () => { renderer = create(<Harness />); }); await settleMeals();
  act(() => model.changeMetadata("name", `${flow} meal`));
  const initialCount = (await service.listMeals()).items.length;
  if (flow === "manual") {
    press("Log manually");
    press("Add Brown rice, cooked");
    press("Add to meal");
  } else {
    press("Add a photo");
    await act(async () => { await model.takePhoto(); });
    press("Try demo analysis");
    expect(model.step).toBe("photo-confirm");
    await act(async () => { await model.analyse(); });
    expect(model.step).toBe("analysis");
  }
  press("Advanced");
  expect(text()).toContain("Symptoms / How you feel");
  expect(text()).toContain("No symptoms registered");
  press("Add symptoms");
  searchSymptoms("  BLOAT  ");
  expect(text()).toContain("Bloating");
  expect(text()).not.toContain("Fatigue");
  press("Bloating");
  expect(model.session.draft.symptoms).toEqual([]);
  searchSymptoms("fat");
  press("Fatigue");
  press("Fatigue");
  searchSymptoms("not a symptom");
  expect(text()).toContain("No matching symptoms");
  press("Done");
  expect(model.session.draft.symptoms).toEqual(["bloating"]);
  press("Advanced");
  expect(model.session.draft.symptoms).toEqual(["bloating"]);
  press("Review meal");
  expect(model.step).toBe("summary");
  expect(text()).toContain("Bloating");
  expect(text()).not.toContain("Fatigue");
  expect(text()).not.toContain("Optional · Select any that apply");
  expect((await service.listMeals()).items).toHaveLength(initialCount);
  act(() => model.back());
  press("Edit symptoms");
  expect(control("Bloating").props.accessibilityState.checked).toBe(true);
  press("Bloating");
  press("Cancel");
  expect(model.session.draft.symptoms).toEqual(["bloating"]);
  press("Review meal");
  await act(async () => { await control("Save meal").props.onPress(); });
  expect(model.step).toBe("saved");
  expect((await service.listMeals()).items[0].symptoms).toEqual([expect.objectContaining({ symptomCode: "bloating" })]);
  act(() => model.startNew());
  expect(model.session.draft.symptoms).toEqual([]);
});

it("shows a non-interactive empty state when no symptoms were logged", async () => {
  await act(async () => { renderer = create(<Harness />); }); await settleMeals();
  act(() => model.changeMetadata("name", "No symptoms meal"));
  press("Log manually");
  press("Add White rice, cooked");
  press("Add to meal");
  press("Advanced");
  expect(text()).toContain("No symptoms registered");
  expect(control("No symptoms registered")).toBeUndefined();
  press("Add symptoms");
  press("Done");
  expect(model.session.draft.symptomsAnswer).toBe("unanswered");
  press("Review meal");
  expect(text()).toContain("No symptoms registered");
  expect(model.session.draft.symptoms).toEqual([]);
});

it("creates a private symptom, adds it to the meal, and offers it on the next meal", async () => {
  await act(async () => { renderer = create(<Harness />); }); await settleMeals();
  act(() => model.changeMetadata("name", "Lunch"));
  press("Log manually");
  press("Add White rice, cooked");
  press("Add to meal");
  press("Advanced");
  press("Add symptoms");
  searchSymptoms("Dry mouth");
  await act(async () => { control("Create symptom “Dry mouth”").props.onPress(); });
  await settleMeals();
  const savedSymptom = (await service.listSymptoms()).find(item => item.localizedLabels.en === "Dry mouth");
  expect(savedSymptom).toBeDefined();
  expect((await createMockMealService("other-account").listSymptoms()).some(item => item.code === savedSymptom?.code)).toBe(false);
  expect(control("Dry mouth").props.accessibilityState.checked).toBe(true);
  expect(model.session.draft.symptoms).toEqual([]);
  press("Done");
  press("Review meal");
  await act(async () => { await control("Save meal").props.onPress(); });
  expect((await service.listMeals()).items[0].symptoms).toEqual([
    expect.objectContaining({ symptomCode: savedSymptom?.code, labelSnapshot: { en: "Dry mouth" } }),
  ]);
  act(() => { model.startNew(); model.changeMetadata("name", "Dinner"); });
  press("Log manually");
  press("Advanced");
  press("Add symptoms");
  searchSymptoms("dry mouth");
  expect(control("Dry mouth").props.accessibilityState.checked).toBe(false);
  expect(control("Create symptom “dry mouth”")).toBeUndefined();
});
