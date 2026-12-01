import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText } from "react-native";
import { AuthProvider, useAuth } from "../features/auth";
import { GlucoseProvider, useGlucoseBackend } from "../features/glucose";
import { TodayScreen } from "../features/today/components/TodayScreen";
import SavedMealRoute from "../app/meals/[id]";
import { MealSummary } from "../features/meals/components/MealSummary";
import { MealTestProvider, settleMeals, resetMockMeals } from "../features/meals/__fixtures__/render";
import { mockUser } from "../fixtures/user";
import { createMockMealService } from "../features/meals/services/mockMealService";
import { demoDraft } from "../fixtures/meals";
import { PrimaryButton } from "../components/PrimaryButton";

const mockPush = jest.fn(), mockBack = jest.fn(), mockDismissTo = jest.fn();
let mockMealId: string;
jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: true, apiBaseUrl: "https://must-not-be-contacted.invalid" } }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), router: { back: () => mockBack(), dismissTo: (href: string) => mockDismissTo(href) }, useLocalSearchParams: () => ({ id: mockMealId }), useFocusEffect: (callback: () => void) => jest.requireActual("react").useEffect(callback, [callback]) }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../components/icons/AppIcon", () => ({ __esModule: true, default: () => null }));
let renderer: ReactTestRenderer;
function Content({ detail }: { detail: boolean }) {
  const auth = useAuth(), glucose = useGlucoseBackend(auth.profile?.id, auth.getAccessToken, auth.refreshAccessToken);
  return <GlucoseProvider remote={glucose}>{detail ? <SavedMealRoute /> : <TodayScreen />}</GlucoseProvider>;
}
function App({ detail = false }: { detail?: boolean }) { return <AuthProvider><MealTestProvider><Content detail={detail} /></MealTestProvider></AuthProvider>; }
const text = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
beforeEach(() => { resetMockMeals(); jest.clearAllMocks(); });
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("opens the exact logged meal's read-only saved summary from Today without HTTP", async () => {
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Mock navigation must stay offline"));
  const service = createMockMealService(mockUser.id), meal = await service.save({ ...demoDraft(), name: "Selected lunch", notes: "Saved note for this meal" }, "today-open-meal");
  await act(async () => { renderer = create(<App />); }); await settleMeals();
  const row = renderer.root.findAll(node => node.props.accessibilityLabel === "View meal Selected lunch" && typeof node.props.onPress === "function")[0];
  expect(row).toBeDefined(); act(() => row.props.onPress());
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/meals/[id]", params: { id: meal.id } });
  mockMealId = meal.id; await act(async () => { renderer.update(<App detail />); }); await settleMeals();
  const model = renderer.root.findByType(MealSummary).props.model;
  expect(model.step).toBe("summary"); expect(model.viewed.id).toBe(meal.id);
  expect(model.totals.carbs).toBe(meal.nutrition.macroSplit.items[0].grams);
  expect(text()).toContain("Saved note for this meal"); expect(text()).not.toContain("Meal name");
  const close = renderer.root.findAll(node => node.props.accessibilityLabel === "Close"
    && node.props.accessibilityHint === "Go to home" && typeof node.props.onPress === "function")[0];
  act(() => close.props.onPress());
  expect(mockDismissTo).toHaveBeenCalledWith("/today");
  const back = renderer.root.findAll(node => node.props.accessibilityLabel === "Back" && typeof node.props.onPress === "function")[0];
  act(() => back.props.onPress()); expect(mockBack).toHaveBeenCalledTimes(1); expect(network).not.toHaveBeenCalled();
});
it("loads a linked meal directly even when it is outside the loaded history page", async () => {
  const service = createMockMealService(mockUser.id);
  const olderDate = new Date();
  olderDate.setDate(olderDate.getDate() - 30);
  const meal = await service.save({ ...demoDraft(), name: "Older linked meal", loggedAt: olderDate.toISOString() }, "old-linked-meal");
  for (let i = 0; i < 20; i++) await service.save({ ...demoDraft(), name: `Newer meal ${i}` }, `newer-${i}`);
  expect((await service.listMeals()).items.some(row => row.id === meal.id)).toBe(false);
  mockMealId = meal.id; await act(async () => { renderer = create(<App detail />); }); await settleMeals();
  expect(renderer.root.findByType(MealSummary).props.model.viewed.id).toBe(meal.id);
  expect(text()).toContain("Older linked meal");
});
it("shows a recoverable error for a removed or inaccessible meal", async () => {
  mockMealId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
  await act(async () => { renderer = create(<App detail />); }); await settleMeals();
  expect(renderer.root.findAllByType(MealSummary)).toHaveLength(0);
  expect(text()).toContain("Could not load this meal. It may have been removed.");
  const back = renderer.root.findAllByType(PrimaryButton).find(node => node.props.label === "Back")!;
  act(() => back.props.onPress()); expect(mockBack).toHaveBeenCalledTimes(1);
});

it("opens meal entry above Home from the health-area menu", async () => {
  await act(async () => { renderer = create(<App />); }); await settleMeals();
  for (const label of ["Open health area menu", "Health area Meal"]) {
    const button = renderer.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === "function")[0];
    expect(button).toBeDefined(); act(() => button.props.onPress());
  }
  expect(mockPush).toHaveBeenCalledWith("/meals/add");
});
