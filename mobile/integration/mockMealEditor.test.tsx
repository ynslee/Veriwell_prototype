import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText, TextInput } from "react-native";
import { AuthProvider, useAuth } from "../features/auth";
import { MealScreen } from "../features/meals/components/MealScreen";
import { MealTestProvider, settleMeals, resetMockMeals } from "../features/meals/__fixtures__/render";
import { createMockMealService } from "../features/meals/services/mockMealService";
import { PrimaryButton } from "../components/PrimaryButton";

jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: true, apiBaseUrl: "https://must-not-be-contacted.invalid" } }));
jest.mock("expo-router", () => ({ router: { replace: jest.fn() }, useFocusEffect: (callback: () => void) => jest.requireActual("react").useEffect(callback, [callback]) }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
let renderer: ReactTestRenderer, accountId: string;
function Demo() { const { profile } = useAuth(); accountId = profile!.id; return <MealScreen accountId={accountId} />; }
async function mount() { await act(async () => { renderer = create(<AuthProvider><MealTestProvider><Demo /></MealTestProvider></AuthProvider>); }); await settleMeals(); }
async function action(label: string) { const button = renderer.root.findAllByType(PrimaryButton).find(node => node.props.label === label)!; expect(button).toBeDefined(); await act(async () => { await button.props.onPress(); }); await settleMeals(); }
function input(label: string) { return renderer.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === label)!; }
const texts = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
beforeEach(() => resetMockMeals());
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("runs the actual start:mock meal UI without login or HTTP, including save, edit and remount", async () => {
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Mock mode must stay offline"));
  await mount(); expect(accountId).toBeTruthy();
  expect(texts()).toContain("Mock mode · Meals are saved in memory until the app reloads. No backend connection.");
  act(() => input("Meal name").props.onChangeText("Mock dinner")); await action("Log manually");
  const add = renderer.root.findAll(node => node.props.accessibilityLabel === "Add Brown rice, cooked" && typeof node.props.onPress === "function")[0];
  act(() => add.props.onPress()); await settleMeals();
  const grams = renderer.root.findAll(node => node.props.accessibilityLabel === "Grams (g)" && typeof node.props.onPress === "function")[0];
  act(() => grams.props.onPress()); act(() => input("Amount").props.onChangeText("200"));
  await action("Add to meal"); await action("Review meal"); await action("Save meal");
  expect(texts()).toContain("Meal saved");
  const service = createMockMealService(accountId), meal = (await service.listMeals()).items.find(row => row.name === "Mock dinner")!;
  expect(meal.ingredients[0].portion).toMatchObject({ grams: "200", input: { kind: "defined", quantity: "1", measuredOverride: { quantity: "200", unit: "g" } }, definitionSnapshot: { grams: "150" } });
  expect(meal.ingredients[0].sourceRecordId).toBeTruthy(); expect(meal.nutrition.gi.status).toBe("unavailable");
  await action("View saved meals");
  const edit = renderer.root.findAll(node => node.props.accessibilityLabel === "Edit Mock dinner" && typeof node.props.onPress === "function")[0];
  act(() => edit.props.onPress()); act(() => input("Meal name").props.onChangeText("Updated mock dinner")); await action("Save changes");
  expect((await service.getMeal(meal.id)).revision).toBe(2);
  act(() => renderer.unmount()); await mount(); expect(texts()).toContain("Updated mock dinner");
  expect(network).not.toHaveBeenCalled();
});
