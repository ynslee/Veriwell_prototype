import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText } from "react-native";
import { HistoryScreen } from "../features/history/components/HistoryScreen";
import { MealHistoryRow } from "../features/history/components/MealHistoryRow";
import { GlucoseHistoryRow } from "../features/glucose/components/GlucoseHistoryRow";
import { GlucoseTestProvider } from "../test-utils/GlucoseTestProvider";
import { glucoseTestMeasurements } from "../test-utils/glucoseFixtures";
import { settleMeals } from "../features/meals/__fixtures__/render";
import { wireMeal } from "../features/meals/__fixtures__/wire";
import { getHistoryDateBounds } from "../features/history/services/history";
import type { GlucoseRemoteBackend } from "../features/glucose/services/glucoseHistory";

jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: false, apiBaseUrl: "https://api.veriwell.test" } }));
jest.mock("../features/auth", () => {
  const auth = { status: "authenticated", profile: { id: "review-live" }, getAccessToken: async () => "review-token", refreshAccessToken: async () => null };
  return { useAuth: () => auth };
});
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn(), setParams: jest.fn() }), useFocusEffect: (callback: () => void) => jest.requireActual("react").useEffect(callback, [callback]) }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../components/icons/AppIcon", () => ({ __esModule: true, default: () => null }));
let renderer: ReactTestRenderer;
let remote: GlucoseRemoteBackend | undefined;
function Review() { return <GlucoseTestProvider remote={remote}><HistoryScreen /></GlucoseTestProvider>; }
async function mount() { await act(async () => { renderer = create(<Review />); }); await settleMeals(); }
async function press(label: string) {
  const button = renderer.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === "function")[0];
  expect(button).toBeDefined(); await act(async () => { await button.props.onPress(); }); await settleMeals();
}
const hasText = (value: string) => renderer.root.findAllByType(NativeText).some(node => node.props.children === value);
const atDay = (daysAgo: number) => { const value = new Date(); value.setDate(value.getDate() - daysAgo); value.setHours(12, 0, 0, 0); return value.toISOString(); };
beforeEach(() => { remote = undefined; });
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("queries the authenticated meal API with local-day bounds and retries without hiding readings", async () => {
  let fail = true;
  const requests: URL[] = [];
  const rows = [{ ...wireMeal, name: "Live lunch", logged_at: atDay(0) }, { ...wireMeal, id: "ffffffff-ffff-4fff-8fff-ffffffffffff", name: "Live yesterday", logged_at: atDay(1) }];
  jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const parsed = new URL(String(url)); requests.push(parsed);
    expect(parsed.pathname).toBe("/api/v1/meals"); expect((init!.headers as Record<string, string>).Authorization).toBe("Bearer review-token");
    if (fail) throw new Error("Unavailable source");
    const from = Date.parse(parsed.searchParams.get("from")!), to = Date.parse(parsed.searchParams.get("to")!);
    return { ok: true, status: 200, json: async () => ({ items: rows.filter(row => Date.parse(row.logged_at) >= from && Date.parse(row.logged_at) < to), next_cursor: null }) } as Response;
  });
  await mount(); expect(hasText("Could not load meals.")).toBe(true);
  expect(renderer.root.findAllByType(GlucoseHistoryRow)).toHaveLength(5); expect(hasText("No records match these filters.")).toBe(false);
  const bounds = getHistoryDateBounds({ kind: "Today" })!;
  expect(requests[0].searchParams.get("from")).toBe(new Date(bounds.start).toISOString()); expect(requests[0].searchParams.get("to")).toBe(new Date(bounds.end).toISOString());
  fail = false; await press("Try loading meals again");
  expect(renderer.root.findByType(MealHistoryRow).props.meal.name).toBe("Live lunch"); expect(hasText("Could not load meals.")).toBe(false);
  await press("History date filter"); await press("Yesterday");
  expect(renderer.root.findByType(MealHistoryRow).props.meal.name).toBe("Live yesterday");
  const yesterday = getHistoryDateBounds({ kind: "Yesterday" })!;
  expect(requests[requests.length - 1].searchParams.get("from")).toBe(new Date(yesterday.start).toISOString());
  const before = requests.length; await press("History category Glucose"); await press("History date filter"); await press("Last 7 days");
  expect(requests).toHaveLength(before); expect(renderer.root.findAllByType(MealHistoryRow)).toHaveLength(0);
});
it("offers pagination instead of a false empty state when older readings have not loaded", async () => {
  const today = { ...glucoseTestMeasurements[0], measuredAt: atDay(0) }, yesterday = { ...glucoseTestMeasurements[1], measuredAt: atDay(1) };
  const listPage = jest.fn(async (cursor?: string) => cursor ? { measurements: [yesterday], nextCursor: null } : { measurements: [today], nextCursor: "older" });
  remote = { accountId: "review-live", service: { listPage, listTags: async () => [], createTag: jest.fn(), submit: jest.fn(), update: jest.fn(), remove: jest.fn() } };
  jest.spyOn(globalThis, "fetch").mockResolvedValue({ ok: true, status: 200, json: async () => ({ items: [], next_cursor: null }) } as Response);
  await mount(); await press("History category Glucose"); await press("History date filter"); await press("Yesterday");
  expect(renderer.root.findAllByType(GlucoseHistoryRow)).toHaveLength(0); expect(hasText("No records match these filters.")).toBe(false);
  expect(hasText("More records are available. Load more to continue.")).toBe(true);
  await press("Load more records");
  expect(listPage).toHaveBeenCalledWith("older", expect.any(AbortSignal));
  expect(renderer.root.findByType(GlucoseHistoryRow).props.measurement.id).toBe(yesterday.id);
  expect(hasText("More records are available. Load more to continue.")).toBe(false);
});
