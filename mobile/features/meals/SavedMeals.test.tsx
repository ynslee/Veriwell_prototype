import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText, TextInput } from "react-native";
import { resetMockMeals } from "./api/mockMeals";
import { createMockMealService } from "./services/mockMealService";
import { useMealFlow, type MealFlow } from "./hooks/useMealFlow";
import { SavedMeals } from "./components/MealSummary";
import { PrimaryButton } from "../../components/PrimaryButton";
import { MealTestProvider, settleMeals } from "./__fixtures__/render";

jest.mock("../../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
let model: MealFlow, renderer: ReactTestRenderer;
const service = createMockMealService("saved-search-test");
function Body() { const current = useMealFlow("saved-search-test", jest.fn(), { accountId: "saved-search-test", service }); useEffect(() => { model = current; }); return <SavedMeals model={current} />; }
function Harness() { return <MealTestProvider><Body /></MealTestProvider>; }
const text = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
function press(label: string) { const node = renderer.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === "function")[0]; act(() => node.props.onPress()); }
async function mount() { await act(async () => { renderer = create(<Harness />); }); await settleMeals(); }
beforeEach(() => resetMockMeals());
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("searches saved names and frozen ingredient names case-insensitively", async () => {
  await mount(); const search = renderer.root.findByType(TextInput);
  act(() => search.props.onChangeText("  RICE & CHICKEN  "));
  expect(model.filteredSavedMeals.map(meal => meal.name)).toEqual(["Rice & chicken bowl"]);
  act(() => search.props.onChangeText("avocado")); expect(model.filteredSavedMeals.map(meal => meal.name)).toEqual(["Rice & chicken bowl"]);
  act(() => search.props.onChangeText("pasta")); expect(text()).toContain("No matching meals in the loaded results.");
  act(() => search.props.onChangeText("")); expect(model.filteredSavedMeals).toHaveLength(2);
});
it("requires confirmation, deletes with a revision, and isolates mock accounts", async () => {
  const remove = jest.spyOn(service, "deleteMeal"); await mount(); const meal = model.session.saved[0]; press(`Delete ${meal.name}`);
  expect(model.pendingDelete?.id).toBe(meal.id); expect(model.session.saved).toHaveLength(2);
  const cancel = renderer.root.findAllByType(PrimaryButton).find(node => node.props.label === "Cancel")!; act(() => cancel.props.onPress());
  expect(model.pendingDelete).toBeNull(); press(`Delete ${meal.name}`);
  await act(async () => { await model.confirmDelete(); }); await settleMeals();
  expect(remove).toHaveBeenCalledWith(meal.id, meal.revision);
  expect(model.session.saved.map(item => item.id)).not.toContain(meal.id);
  expect((await createMockMealService("other-account").listMeals()).items).toHaveLength(2);
  act(() => renderer.unmount()); await mount(); expect(model.session.saved).toHaveLength(1);
});
it("retains the selected meal after a delete failure and allows an explicit retry", async () => {
  const remove = jest.spyOn(service, "deleteMeal").mockRejectedValueOnce(new Error("Failed")); await mount(); press(`Delete ${model.session.saved[0].name}`);
  await act(async () => { await model.confirmDelete(); }); expect(model.session.saved).toHaveLength(2);
  expect(model.pendingDelete).not.toBeNull(); expect(text()).toContain("Could not delete the meal. Please try again.");
  await act(async () => { await model.confirmDelete(); }); await settleMeals();
  expect(remove).toHaveBeenCalledTimes(2); expect(model.session.saved).toHaveLength(1);
});
