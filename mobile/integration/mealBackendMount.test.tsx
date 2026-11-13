import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText, TextInput } from "react-native";
import { QueryClient } from "@tanstack/react-query";
import { AppQueryProvider } from "../providers/AppQueryProvider";
import { createMockMealService } from "../features/meals/services/mockMealService";
import { resetMockMeals } from "../features/meals/api/mockMeals";
import { MealFlowScreen } from "../features/meals/components/MealScreen";
import { useMealBackend } from "../features/meals/hooks/useMeals";
import { MealTestProvider, settleMeals } from "../features/meals/__fixtures__/render";
import { wireMeal } from "../features/meals/__fixtures__/wire";

jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: false } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);

it("activates the parent's authenticated backend before the child starts its first queries", async () => {
  const fetchImpl = jest.fn(async (url: RequestInfo | URL) => {
    const path = new URL(String(url)).pathname;
    const data = path.endsWith("/meals") ? { items: [wireMeal], next_cursor: null }
      : path.endsWith("/nutrition-display-preferences") ? { component_codes: ["CHOAVL"], show_macro_split: true, show_gi: false, show_ingredient_breakdown: false, energy_unit: "kcal", revision: 1, updated_at: null }
      : { items: [] };
    return { ok: true, status: 200, json: async () => data } as Response;
  });
  const options = { baseUrl: "https://api.veriwell.test", getAccessToken: async () => "token", fetchImpl };
  function Parent() {
    const backend = useMealBackend("account", options);
    return <MealFlowScreen accountId="account" backend={backend} />;
  }
  let renderer!: ReactTestRenderer;
  try {
    await act(async () => { renderer = create(<MealTestProvider><Parent /></MealTestProvider>); }); await settleMeals();
    expect(fetchImpl.mock.calls.some(([url]) => new URL(String(url)).pathname.endsWith("/meals"))).toBe(true);
    const texts = renderer.root.findAllByType(NativeText).map(node => node.props.children);
    expect(texts).toContain(wireMeal.name);
    expect(texts).not.toContain("Could not load saved meals.");
  } finally { act(() => renderer?.unmount()); }
});

it("keeps cached meals after a refresh failure and shows history errors only beside saved meals", async () => {
  resetMockMeals();
  const service = createMockMealService("history-error-test"), backend = { accountId: "history-error-test", service };
  const list = service.listMeals;
  let fail = false;
  const spy = jest.spyOn(service, "listMeals").mockImplementation((...args) => fail ? Promise.reject(new Error("Offline")) : list(...args));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  let renderer!: ReactTestRenderer;
  const texts = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
  async function press(label: string) {
    const button = renderer.root.findAll(node => (node.props.label === label || node.props.accessibilityLabel === label) && typeof node.props.onPress === "function")[0];
    expect(button).toBeDefined();
    await act(async () => { await button.props.onPress(); }); await settleMeals();
  }
  try {
    await act(async () => { renderer = create(<AppQueryProvider client={client}><MealFlowScreen accountId={backend.accountId} backend={backend} /></AppQueryProvider>); }); await settleMeals();
    expect(texts()).toContain("Rice & chicken bowl");
    fail = true;
    await act(async () => { await client.invalidateQueries({ queryKey: ["meal-data", backend.accountId, "history"] }); }); await settleMeals();
    expect(texts()).toContain("Rice & chicken bowl");
    expect(texts()).toContain("Could not refresh saved meals. Previously loaded meals are still shown.");
    expect(texts()).not.toContain("Could not load saved meals.");
    act(() => renderer.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === "Meal name")!.props.onChangeText("Lunch"));
    await press("Log manually");
    expect(texts()).not.toContain("Could not refresh saved meals. Previously loaded meals are still shown.");
    await press("Back");
    fail = false; await press("Try again");
    expect(texts()).toContain("Rice & chicken bowl");
    expect(texts()).not.toContain("Could not refresh saved meals. Previously loaded meals are still shown.");
  } finally { act(() => renderer?.unmount()); spy.mockRestore(); }
});
