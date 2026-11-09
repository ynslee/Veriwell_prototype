import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useEffect } from "react";
import { Text as NativeText } from "react-native";
import { createDemoMeals } from "../../../fixtures/meals";
import { useMealFlow, type MealFlow } from "../hooks/useMealFlow";
import { MealEditor } from "./MealEditor";
import { MealSummary } from "./MealSummary";

jest.mock("../../../constants/appConfig", () => ({ appConfig: { useMocks: false } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

let renderer: ReactTestRenderer;
let model: MealFlow;
function Harness({ editor = false }: { editor?: boolean }) {
  const currentModel = useMealFlow("summary-test", jest.fn());
  useEffect(() => { model = currentModel; });
  return editor ? <MealEditor model={currentModel} /> : <MealSummary model={currentModel} />;
}
const text = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
afterEach(() => act(() => renderer?.unmount()));

it("shows No symptoms and no selection hint on an empty meal summary", async () => {
  await act(async () => { renderer = create(<Harness />); });
  act(() => model.review());
  expect(text()).toContain("Symptoms / How you feel");
  expect(text()).toContain("No symptoms");
  expect(text()).not.toContain("Optional · Select any that apply");
  expect(text()).not.toContain("Bloating");
});

it("keeps the full picker in the editor and shows only its selections in the summary", async () => {
  await act(async () => { renderer = create(<Harness editor />); });
  act(() => model.setAdvanced(true));
  expect(text()).toContain("Optional · Select any that apply");
  expect(text()).toContain("Bloating");
  expect(text()).toContain("Fatigue");
  const choose = renderer.root.find(node => node.props.accessibilityLabel === "Bloating"
    && typeof node.props.onPress === "function" && typeof node.type !== "string");
  act(() => choose.props.onPress());
  act(() => { model.review(); renderer.update(<Harness />); });
  expect(text()).toContain("Bloating");
  expect(text()).not.toContain("Fatigue");
  expect(text()).not.toContain("No symptoms");
  expect(text()).not.toContain("Optional · Select any that apply");
  expect(renderer.root.findAll(node => node.props.accessibilityRole === "checkbox")).toHaveLength(0);
});

it("shows the viewed saved meal's symptoms rather than the current draft's", async () => {
  await act(async () => { renderer = create(<Harness />); });
  act(() => model.updateDraft({ symptoms: ["bloating"] }));
  act(() => model.viewSaved({ ...createDemoMeals()[0], symptoms: ["fatigue", "headache"] }));
  expect(text()).toContain("Fatigue");
  expect(text()).toContain("Headache");
  expect(text()).not.toContain("Bloating");
  expect(text()).not.toContain("No symptoms");
});

it("shows calories inside meal composition only when enabled", async () => {
  await act(async () => { renderer = create(<Harness />); });
  act(() => model.reuse(createDemoMeals()[0]));
  act(() => model.review());
  expect(text()).not.toContain("Estimated energy");
  expect(text()).not.toContain("Demo estimate from ingredients and portions.");
  const toggle = renderer.root.findAll(node => node.props.accessibilityLabel === "Show kcal"
    && typeof node.props.onValueChange === "function")[0];
  await act(async () => { await toggle.props.onValueChange(true); });
  expect(model.session.showCalories).toBe(true);
  expect(text()).toContain("Demo estimate from ingredients and portions.");
  const ordered = renderer.root.findAll(node => node.props.accessibilityLabel === "Meal composition"
    || (typeof node.props.accessibilityLabel === "string" && node.props.accessibilityLabel.startsWith("Estimated energy:")));
  expect(ordered[0].props.accessibilityLabel).toMatch(/^Estimated energy:/);
  expect(renderer.root.findAll(node => typeof node.props.accessibilityLabel === "string"
    && node.props.accessibilityLabel.startsWith("Estimated energy:")).length).toBeGreaterThan(0);
  await act(async () => { await toggle.props.onValueChange(false); });
  expect(text()).not.toContain("Demo estimate from ingredients and portions.");
});

it("does not show a partial energy total when an ingredient has unknown nutrients", async () => {
  await act(async () => { renderer = create(<Harness />); });
  const meal = createDemoMeals()[0];
  act(() => model.reuse({ ...meal, ingredients: [{ ...meal.ingredients[0], food: { ...meal.ingredients[0].food, carbs: null } }] }));
  act(() => model.review());
  await act(async () => { await model.toggleCalories(); });
  expect(text()).toContain("Energy is unavailable because one or more ingredients have unknown nutrients.");
  expect(text()).not.toContain("Demo estimate from ingredients and portions.");
});
