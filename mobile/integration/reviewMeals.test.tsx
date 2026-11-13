import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { AuthProvider } from "../features/auth";
import { GlucoseTestProvider } from "../test-utils/GlucoseTestProvider";
import { HistoryScreen } from "../features/history/components/HistoryScreen";
import { MealHistoryRow } from "../features/history/components/MealHistoryRow";
import { GlucoseHistoryRow } from "../features/glucose/components/GlucoseHistoryRow";
import { resetMockMeals, settleMeals } from "../features/meals/__fixtures__/render";
import { createMockMealService } from "../features/meals/services/mockMealService";
import { useAppMealBackend, useUpdateMeal, useDeleteMeal } from "../features/meals";
import type { Meal } from "../features/meals";
import { mockUser } from "../fixtures/user";
import { demoDraft, demoFoods } from "../fixtures/meals";
import { Text as NativeText } from "react-native";

const mockPush = jest.fn(), mockSetParams = jest.fn();
jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: true, apiBaseUrl: "https://must-not-be-contacted.invalid" } }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, setParams: mockSetParams }), useFocusEffect: (callback: () => void) => jest.requireActual("react").useEffect(callback, [callback]) }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../components/icons/AppIcon", () => ({ __esModule: true, default: () => null }));
let renderer: ReactTestRenderer;
let updateMeal: (meal: Meal, name: string) => Promise<Meal>, deleteMeal: (meal: Meal) => Promise<void>;
function Review() {
  const backend = useAppMealBackend(), update = useUpdateMeal(backend), remove = useDeleteMeal(backend);
  updateMeal = (meal, name) => update.mutateAsync({ mealId: meal.id, revision: meal.revision, changes: { name } });
  deleteMeal = meal => remove.mutateAsync({ mealId: meal.id, revision: meal.revision });
  return <HistoryScreen />;
}
async function mount() { await act(async () => { renderer = create(<AuthProvider><GlucoseTestProvider><Review /></GlucoseTestProvider></AuthProvider>); }); await settleMeals(); }
async function press(label: string) {
  const target = renderer.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === "function")[0];
  expect(target).toBeDefined(); await act(async () => { await target.props.onPress(); }); await settleMeals();
}
function atDay(daysAgo: number, hour: number, minute = 0) { const date = new Date(); date.setDate(date.getDate() - daysAgo); date.setHours(hour, minute, 0, 0); return date.toISOString(); }
const meals = () => renderer.root.findAllByType(MealHistoryRow);
const readings = () => renderer.root.findAllByType(GlucoseHistoryRow);
const service = createMockMealService(mockUser.id);
beforeEach(async () => {
  resetMockMeals(); jest.clearAllMocks();
  for (const meal of (await service.listMeals()).items) await service.deleteMeal(meal.id, meal.revision);
});
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("shows one dated timeline, filters meals, and opens their saved summaries without HTTP", async () => {
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Offline mock mode"));
  const lunch = await service.save({ ...demoDraft(), name: "Review lunch", loggedAt: atDay(0, 14) }, "review-lunch");
  await service.save({ ...demoDraft(), name: "Yesterday dinner", loggedAt: atDay(1, 18) }, "review-yesterday");
  await mount(); expect(meals()).toHaveLength(1); expect(readings()).toHaveLength(5);
  const timeline = renderer.root.findAll(node => node.type === MealHistoryRow || node.type === GlucoseHistoryRow).map(node => Date.parse(node.props.meal?.loggedAt ?? node.props.measurement.measuredAt));
  expect(timeline).toEqual([...timeline].sort((a, b) => b - a));
  await press("History category Meals"); expect(meals()).toHaveLength(1); expect(readings()).toHaveLength(0);
  await press("View meal Review lunch"); expect(mockPush).toHaveBeenCalledWith({ pathname: "/meals/[id]", params: { id: lunch.id } });
  await press("History date filter"); await press("Yesterday"); expect(meals().map(row => row.props.meal.name)).toEqual(["Yesterday dinner"]);
  await press("History category All"); expect(readings()).toHaveLength(2); expect(meals()).toHaveLength(1);
  await press("History date filter"); await press("Last 7 days"); expect(meals()).toHaveLength(2); expect(readings()).toHaveLength(7);
  expect(network).not.toHaveBeenCalled();
});
it("paginates the selected date range and responds to meal edits and deletes", async () => {
  for (let i = 0; i < 25; i++) await service.save({ ...demoDraft(), name: `Review meal ${i}`, loggedAt: atDay(0, 12, i) }, `review-page-${i}`);
  await mount(); await press("History category Meals"); expect(meals()).toHaveLength(20);
  await press("Load more records"); expect(meals()).toHaveLength(25);
  const selected = meals()[0].props.meal as Meal;
  let changed!: Meal; await act(async () => { changed = await updateMeal(selected, "Updated in review"); }); await settleMeals();
  expect(meals().some(row => row.props.meal.name === "Updated in review")).toBe(true);
  await act(async () => { await deleteMeal(changed); }); await settleMeals();
  expect(meals()).toHaveLength(24); expect(meals().some(row => row.props.meal.id === selected.id)).toBe(false);
});
it("renders frozen complete, partial, missing and zero carbohydrate values distinctly", async () => {
  const full = await service.save({ ...demoDraft(), name: "Frozen macros", loggedAt: atDay(0, 13) }, "frozen-row");
  const missing = await service.createCustomFood({ name: "Unknown ingredient", basisUnit: "g", nutrients: [{ componentCode: "CHOAVL", valuePer100: null, status: "missing", originalLabel: null, missingReason: "not_provided" }], portions: [], preparation: null, densityGPerMl: null });
  const input = demoDraft(), unknown = { ...input.ingredients[0], sourceRecordId: missing.food.sourceRecordId, origin: "custom" as const };
  await service.save({ ...input, name: "Unknown macros", loggedAt: atDay(0, 14), ingredients: [unknown] }, "unknown-row");
  await service.save({ ...input, name: "Partial macros", loggedAt: atDay(0, 15), ingredients: [input.ingredients[0], { ...unknown, entryId: "ffffffff-ffff-4fff-8fff-000000000002" }] }, "partial-row");
  await service.updateCustomFood(missing.id, { nutrients: [{ componentCode: "CHOAVL", valuePer100: "100", status: "known", originalLabel: null, missingReason: null }] }, missing.revision);
  await service.save({ ...input, name: "Zero carbs", loggedAt: atDay(0, 16), ingredients: [{ ...input.ingredients[0], sourceRecordId: demoFoods[3].sourceRecordId }] }, "zero-row");
  await mount(); await press("History category Meals");
  const text = renderer.root.findAllByType(NativeText).map(row => row.props.children);
  expect(text).toContain("34.5 g carbs"); expect(text).toContain("At least 34.5 g carbs"); expect(text).toContain("Carbs unavailable"); expect(text).toContain("0 g carbs");
  expect(meals().find(row => row.props.meal.id === full.id)?.props.meal.name).toBe("Frozen macros");
});
