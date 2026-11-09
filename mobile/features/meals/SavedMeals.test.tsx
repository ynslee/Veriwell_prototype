import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText, TextInput } from "react-native";
import { appConfig } from "../../constants/appConfig";
import { loadMealSession, resetMealMocks } from "./services/meals";
import * as mealServices from "./services/meals";
import { useMealFlow, type MealFlow } from "./hooks/useMealFlow";
import { SavedMeals } from "./components/MealSummary";
import { PrimaryButton } from "../../components/PrimaryButton";

jest.mock("../../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
let model: MealFlow;
let renderer: ReactTestRenderer;
function Harness() {
  const current = useMealFlow("saved-search-test", jest.fn());
  useEffect(() => { model = current; });
  return <SavedMeals model={current} />;
}
const text = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
function press(label: string) {
  const node = renderer.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === "function")[0];
  act(() => node.props.onPress());
}
beforeEach(() => resetMealMocks());
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("searches names and ingredients case-insensitively and handles no matches", async () => {
  await act(async () => { renderer = create(<Harness />); });
  const search = renderer.root.findByType(TextInput);
  act(() => search.props.onChangeText("  RICE & CHICKEN  "));
  expect(model.filteredSavedMeals.map(meal => meal.name)).toEqual(["Rice & chicken bowl"]);
  act(() => search.props.onChangeText("avocado"));
  expect(model.filteredSavedMeals.map(meal => meal.name)).toEqual(["Rice & chicken bowl"]);
  expect(text()).not.toContain("Chicken, basmati rice and broccoli");
  act(() => search.props.onChangeText("pasta"));
  expect(text()).toContain("No meals match your search.");
  act(() => search.props.onChangeText(""));
  expect(model.filteredSavedMeals).toHaveLength(2);
});

it("requires confirmation, cancels safely, and deletes only the selected account's meal", async () => {
  await act(async () => { renderer = create(<Harness />); });
  const meal = model.session.saved[0];
  press(`Delete ${meal.name}`);
  expect(model.pendingDelete?.id).toBe(meal.id);
  expect(model.session.saved).toHaveLength(2);
  expect(text()).toContain(`Are you sure you want to delete “${meal.name}” from your saved meals?`);
  const cancel = renderer.root.findAllByType(PrimaryButton).find(node => node.props.label === "Cancel")!;
  act(() => cancel.props.onPress());
  expect(model.pendingDelete).toBeNull();
  expect(model.session.saved).toHaveLength(2);
  press(`Delete ${meal.name}`);
  await act(async () => { await model.confirmDelete(); });
  expect(model.pendingDelete).toBeNull();
  expect(model.session.saved.map(item => item.id)).not.toContain(meal.id);
  expect(loadMealSession("saved-search-test").saved).toHaveLength(1);
  expect(loadMealSession("other-account").saved).toHaveLength(2);
  act(() => renderer.unmount());
  await act(async () => { renderer = create(<Harness />); });
  expect(model.session.saved).toHaveLength(1);
});

it("retains the meal after a failed delete and allows retry", async () => {
  await act(async () => { renderer = create(<Harness />); });
  const remove = jest.spyOn(mealServices, "deleteSavedMeal").mockRejectedValueOnce(new Error("failed"));
  press(`Delete ${model.session.saved[0].name}`);
  await act(async () => { await model.confirmDelete(); });
  expect(model.session.saved).toHaveLength(2);
  expect(model.pendingDelete).not.toBeNull();
  expect(text()).toContain("Could not delete the meal. Please try again.");
  await act(async () => { await model.confirmDelete(); });
  expect(remove).toHaveBeenCalledTimes(2);
  expect(model.session.saved).toHaveLength(1);
});

it("prevents deletion outside mock mode", async () => {
  await act(async () => { renderer = create(<Harness />); });
  const meal = model.session.saved[0];
  jest.replaceProperty(appConfig, "useMocks", false);
  act(() => model.requestDelete(meal));
  expect(model.pendingDelete).toBeNull();
  await act(async () => { await model.confirmDelete(); });
  expect(model.session.saved).toHaveLength(2);
});
