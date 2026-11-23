import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText } from "react-native";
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
  press("Bloating");
  press("Fatigue");
  press("Fatigue");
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
  expect(control("Bloating").props.accessibilityState.checked).toBe(true);
  press("Review meal");
  await act(async () => { await control("Save meal").props.onPress(); });
  expect(model.step).toBe("saved");
  expect((await service.listMeals()).items[0].symptoms).toEqual([expect.objectContaining({ symptomCode: "bloating" })]);
  act(() => model.startNew());
  expect(model.session.draft.symptoms).toEqual([]);
});

it("allows manual logging without symptoms and shows No symptoms in the summary", async () => {
  await act(async () => { renderer = create(<Harness />); }); await settleMeals();
  act(() => model.changeMetadata("name", "No symptoms meal"));
  press("Log manually");
  press("Add White rice, cooked");
  press("Add to meal");
  press("Advanced");
  press("No symptoms");
  press("Review meal");
  expect(text()).toContain("No symptoms");
  expect(model.session.draft.symptoms).toEqual([]);
});
