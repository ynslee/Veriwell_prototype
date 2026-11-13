import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText, TextInput } from "react-native";
import { PrimaryButton } from "../../components/PrimaryButton";
import { createDemoMeals } from "../../fixtures/meals";
import { MealFlowScreen } from "./components/MealScreen";
import { MealTestProvider, settleMeals, resetMockMeals } from "./__fixtures__/render";
import { createMockMealService } from "./services/mockMealService";
import type { Meal } from "./types";

jest.mock("../../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
let renderer: ReactTestRenderer;
const service = createMockMealService("history-detail");
const backend = { accountId: "history-detail", service };
const exit = jest.fn();
let meal: Meal;
async function mount() {
  meal = await service.getMeal(createDemoMeals()[0].id);
  await act(async () => { renderer = create(<MealTestProvider><MealFlowScreen accountId="history-detail" backend={backend} initialMeal={meal} onExit={exit} /></MealTestProvider>); });
  await settleMeals();
}
const text = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
function control(label: string) {
  return renderer.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === "function")[0]
    ?? renderer.root.findAllByType(PrimaryButton).find(node => node.props.label === label)!;
}
function press(label: string) { act(() => control(label).props.onPress()); }
beforeEach(() => { resetMockMeals(); exit.mockClear(); });
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("edits a history meal and shows the updated summary without Log another meal", async () => {
  await mount();
  expect(text()).not.toContain("Log another meal");
  press("Edit");
  const name = renderer.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === "Meal name")!;
  act(() => name.props.onChangeText("Updated history lunch"));
  await act(async () => { await control("Save changes").props.onPress(); });
  await settleMeals();
  expect((await service.getMeal(meal.id))).toMatchObject({ name: "Updated history lunch", revision: 2 });
  expect(text()).toContain("Updated history lunch");
  expect(text()).not.toContain("Log another meal");
  expect(control("Edit")).toBeDefined();
  expect(exit).not.toHaveBeenCalled();
});

it("confirms deletion, supports Cancel, and returns to History only after success", async () => {
  const remove = jest.spyOn(service, "deleteMeal");
  await mount();
  press(`Delete ${meal.name}`);
  expect(remove).not.toHaveBeenCalled();
  press("Cancel");
  expect(await service.getMeal(meal.id)).toMatchObject({ id: meal.id });
  expect(exit).not.toHaveBeenCalled();
  press(`Delete ${meal.name}`);
  await act(async () => { await control("Delete meal").props.onPress(); });
  expect(remove).toHaveBeenCalledWith(meal.id, meal.revision);
  expect(exit).toHaveBeenCalledTimes(1);
  await expect(service.getMeal(meal.id)).rejects.toMatchObject({ status: 404 });
});

it("keeps the detail open on a delete failure and allows retry", async () => {
  jest.spyOn(service, "deleteMeal").mockRejectedValueOnce(new Error("Offline"));
  await mount();
  press(`Delete ${meal.name}`);
  await act(async () => { await control("Delete meal").props.onPress(); });
  expect(text()).toContain("Could not delete the meal. Please try again.");
  expect(exit).not.toHaveBeenCalled();
  expect(await service.getMeal(meal.id)).toMatchObject({ id: meal.id });
  await act(async () => { await control("Delete meal").props.onPress(); });
  expect(exit).toHaveBeenCalledTimes(1);
});

it("requires an explicit reload before deleting a newer revision", async () => {
  await mount();
  await service.updateMeal(meal.id, { notes: "Changed elsewhere" }, meal.revision);
  press(`Delete ${meal.name}`);
  await act(async () => { await control("Delete meal").props.onPress(); });
  expect(exit).not.toHaveBeenCalled();
  expect((await service.getMeal(meal.id)).revision).toBe(2);
  await act(async () => { await control("Reload meal").props.onPress(); });
  await act(async () => { await control("Delete meal").props.onPress(); });
  expect(exit).toHaveBeenCalledTimes(1);
});
