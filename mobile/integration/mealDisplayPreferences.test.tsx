import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText } from "react-native";
import { createDemoMeals } from "../fixtures/meals";
import { useMealFlow, type MealFlow } from "../features/meals/hooks/useMealFlow";
import { MealSummary } from "../features/meals/components/MealSummary";
import { MealTestProvider, settleMeals, resetMockMeals } from "../features/meals/__fixtures__/render";
import { createMockMealService } from "../features/meals/services/mockMealService";
import type { MealBackend } from "../features/meals/hooks/useMeals";
import type { NutritionDisplayPreferences } from "../features/meals/types";

jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
let renderer: ReactTestRenderer, model: MealFlow, backend: MealBackend;
function Body() { model = useMealFlow("summary-test", jest.fn(), backend); return <MealSummary model={model} />; }
const text = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
async function mount() { await act(async () => { renderer = create(<MealTestProvider><Body /></MealTestProvider>); }); await settleMeals(); }
beforeEach(() => resetMockMeals());
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("shows energy immediately while saving its preference without locking or refreshing the meal", async () => {
  const service = createMockMealService("summary-test");
  backend = { accountId: "summary-test", service };
  const savePreference = service.updateDisplayPreferences;
  let finish!: () => void;
  const write = jest.spyOn(service, "updateDisplayPreferences").mockImplementation((input, revision) => new Promise<NutritionDisplayPreferences>((resolve, reject) => {
    finish = () => { void savePreference(input, revision).then(resolve, reject); };
  }));
  const reads = [jest.spyOn(service, "preview"), jest.spyOn(service, "listMeals"), jest.spyOn(service, "listSymptoms"), jest.spyOn(service, "getDisplayPreferences")];
  await mount(); act(() => model.reuse(createDemoMeals()[0])); act(() => model.review()); await settleMeals();
  const totals = model.totals, calls = reads.map(spy => spy.mock.calls.length);
  let pending!: Promise<void>;
  await act(async () => { pending = model.toggleCalories(true); }); await settleMeals();
  expect(model.session.showCalories).toBe(true);
  expect(model.preferencesSaving).toBe(true); expect(model.saving).toBe(false);
  expect(model.totals).toEqual(totals); expect(model.previewLoading).toBe(false);
  expect(text()).toContain("Energy from the selected food nutrient data.");
  await act(async () => { await model.toggleCalories(false); });
  expect(write).toHaveBeenCalledTimes(1);
  await act(async () => { finish(); await pending; }); await settleMeals();
  expect(model.preferencesSaving).toBe(false); expect(model.session.showCalories).toBe(true);
  expect(reads.map(spy => spy.mock.calls.length)).toEqual(calls);
});

it("restores the switch after a failed preference save without disturbing meal nutrition", async () => {
  const service = createMockMealService("summary-test");
  backend = { accountId: "summary-test", service };
  let fail!: (error: Error) => void;
  jest.spyOn(service, "updateDisplayPreferences").mockImplementation(() => new Promise((_resolve, reject) => { fail = reject; }));
  await mount(); act(() => model.reuse(createDemoMeals()[0])); act(() => model.review()); await settleMeals();
  const totals = model.totals;
  let pending!: Promise<void>;
  await act(async () => { pending = model.toggleCalories(true); }); await settleMeals();
  expect(model.session.showCalories).toBe(true); expect(model.saving).toBe(false);
  await act(async () => { fail(new Error("Offline")); await pending; }); await settleMeals();
  expect(model.session.showCalories).toBe(false); expect(model.preferencesSaving).toBe(false);
  expect(model.error).toBe("preferences"); expect(model.totals).toEqual(totals);
  expect(text()).toContain("Could not save your display preference. Try again.");
});
