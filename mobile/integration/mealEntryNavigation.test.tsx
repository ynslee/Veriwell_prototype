import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { TextInput } from "react-native";
import AddMealRoute from "../app/meals/add";
import { AuthProvider } from "../features/auth";
import { MealTestProvider, resetMockMeals, settleMeals } from "../features/meals/__fixtures__/render";

const mockBack = jest.fn(), mockReplace = jest.fn();
let mockCanGoBack = true;
jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("expo-router", () => ({
  router: { back: () => mockBack(), canGoBack: () => mockCanGoBack, replace: (path: string) => mockReplace(path) },
  useFocusEffect: (callback: () => void) => jest.requireActual("react").useEffect(callback, [callback])
}));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

let renderer: ReactTestRenderer;
const nameInput = () => renderer.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === "Meal name")!;
async function mount() {
  await act(async () => { renderer = create(<AuthProvider><MealTestProvider><AddMealRoute /></MealTestProvider></AuthProvider>); }); await settleMeals();
}
async function press(label: string) {
  const button = renderer.root.findAll(node => (node.props.accessibilityLabel === label || node.props.label === label) && typeof node.props.onPress === "function")[0];
  expect(button).toBeDefined(); await act(async () => { await button.props.onPress(); }); await settleMeals();
}
beforeEach(() => { resetMockMeals(); jest.clearAllMocks(); mockCanGoBack = true; });
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("backs through meal steps before returning to the originating screen and clears abandoned input", async () => {
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Mock navigation must stay offline"));
  await mount();
  act(() => nameInput().props.onChangeText("Unsaved lunch"));
  await press("Log manually");
  await press("Back");
  expect(nameInput().props.value).toBe("Unsaved lunch");
  expect(mockBack).not.toHaveBeenCalled();
  await press("Back");
  expect(mockBack).toHaveBeenCalledTimes(1); expect(mockReplace).not.toHaveBeenCalled();
  act(() => renderer.unmount()); await mount();
  expect(nameInput().props.value).toBe("");
  expect(network).not.toHaveBeenCalled();
});

it("returns a direct entry to Today when there is no previous screen", async () => {
  mockCanGoBack = false; await mount(); await press("Back");
  expect(mockReplace).toHaveBeenCalledWith("/today"); expect(mockBack).not.toHaveBeenCalled();
});
