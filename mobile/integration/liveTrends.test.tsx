import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText } from "react-native";
import { TrendsScreen } from "../features/trends/components/TrendsScreen";
import { GlucoseScatterPlot } from "../features/trends/components/GlucoseScatterPlot";
import { GlucoseTestProvider } from "../test-utils/GlucoseTestProvider";
import { useGlucose } from "../features/glucose";
import { createGlucoseBackend } from "../features/glucose/services/glucoseHistory";
import { getTrendsBounds } from "../features/trends/services/trends";
import { getPreviousTrendsBounds } from "../features/trends/services/trendsComparison";
import type { GlucoseEntryResponse } from "../features/glucose/schemas/glucoseApi";
import type { GlucoseRemoteBackend } from "../features/glucose/services/glucoseHistory";

const mockSetParams = jest.fn();
let mockAccountId = "trends-account", mockSignedIn = true;
jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: false, apiBaseUrl: "https://api.veriwell.test" } }));
jest.mock("../features/auth", () => {
  const getAccessToken = async () => `token-${mockAccountId}`, refreshAccessToken = async () => null;
  return { useAuth: () => ({ status: mockSignedIn ? "authenticated" : "demo", profile: { id: mockAccountId }, getAccessToken, refreshAccessToken }) };
});
jest.mock("expo-router", () => ({ useRouter: () => ({ setParams: mockSetParams }), useFocusEffect: (callback: () => void) => jest.requireActual("react").useEffect(callback, [callback]) }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
let renderer: ReactTestRenderer, remote: GlucoseRemoteBackend | undefined, glucose: ReturnType<typeof useGlucose>;
let rows: GlucoseEntryResponse[], rangeRequests: URL[], failOlder: boolean;
const id = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
function row(index: number, daysAgo: number, value: number, context: GlucoseEntryResponse["context"] = "fasting"): GlucoseEntryResponse {
  const date = new Date(); date.setDate(date.getDate() - daysAgo); date.setHours(9, index % 60, 0, 0);
  return { id: id(index), value, unit: "mg/dL", measured_at: date.toISOString(), context, note: null, source: "manual", tag_ids: [], created_at: date.toISOString(), updated_at: date.toISOString() };
}
function Screen() { glucose = useGlucose(); return <TrendsScreen />; }
function App() { return <GlucoseTestProvider remote={remote}><Screen /></GlucoseTestProvider>; }
const text = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
const model = () => renderer.root.findByType(GlucoseScatterPlot).props.model;
async function flush() { await act(async () => { await jest.advanceTimersByTimeAsync(100); }); }
async function mount() { await act(async () => { renderer = create(<App />); }); await flush(); await act(async () => { glucose.setPreferredUnit("mg/dL"); }); await flush(); }
async function press(label: string) { const target = renderer.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === "function")[0]; expect(target).toBeDefined(); await act(async () => { await target.props.onPress(); }); await flush(); }
function mockApi() {
  return jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const parsed = new URL(String(url));
    if (parsed.pathname === "/api/v1/tags") return { ok: true, status: 200, json: async () => ({ items: [], next_cursor: null }) } as Response;
    const isCollection = parsed.pathname === "/api/v1/glucose-entries";
    if (isCollection && init?.method === "GET") {
      const bounded = parsed.searchParams.has("from"); if (bounded) rangeRequests.push(parsed);
      if (bounded && parsed.searchParams.has("cursor") && failOlder) throw new Error("Older page unavailable");
      const filtered = rows.filter(entry => (!bounded || Date.parse(entry.measured_at) >= Date.parse(parsed.searchParams.get("from")!)) && (!bounded || Date.parse(entry.measured_at) < Date.parse(parsed.searchParams.get("to")!)))
        .sort((a, b) => Date.parse(b.measured_at) - Date.parse(a.measured_at) || b.id.localeCompare(a.id));
      const offset = Number(parsed.searchParams.get("cursor") ?? 0), limit = Number(parsed.searchParams.get("limit"));
      return { ok: true, status: 200, json: async () => ({ items: filtered.slice(offset, offset + limit), next_cursor: offset + limit < filtered.length ? String(offset + limit) : null }) } as Response;
    }
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (isCollection && init?.method === "POST") {
      const entry = { ...row(500, 0, body.value), ...body, id: id(500), tag_ids: body.tag_ids ?? [], created_at: new Date().toISOString(), updated_at: new Date().toISOString(), unit: "mg/dL" as const };
      rows.push(entry); return { ok: true, status: 201, json: async () => entry } as Response;
    }
    const entryId = parsed.pathname.split("/").pop()!;
    if (init?.method === "PATCH") { const previous = rows.find(entry => entry.id === entryId)!; const updated = { ...previous, ...body, updated_at: new Date().toISOString() }; rows = rows.map(entry => entry.id === entryId ? updated : entry); return { ok: true, status: 200, json: async () => updated } as Response; }
    if (init?.method === "DELETE") { rows = rows.filter(entry => entry.id !== entryId); return { ok: true, status: 204 } as Response; }
    throw new Error(`Unexpected API request: ${parsed.pathname}`);
  });
}
beforeEach(async () => {
  jest.useFakeTimers(); jest.setSystemTime(new Date("2026-11-13T12:00:00Z")); await AsyncStorage.clear();
  mockAccountId = "trends-account"; mockSignedIn = true; remote = undefined; failOlder = false; rangeRequests = [];
  rows = [...Array.from({ length: 50 }, (_, i) => row(i + 1, 1, 180)), ...Array.from({ length: 30 }, (_, i) => row(i + 51, 2, 90, "after_meal")), ...Array.from({ length: 30 }, (_, i) => row(i + 81, 8, 126)), row(200, 20, 72)];
});
afterEach(() => { act(() => renderer?.unmount()); jest.clearAllTimers(); jest.useRealTimers(); jest.restoreAllMocks(); });

it("loads all current and previous readings beyond the history page and converts display units without re-fetching", async () => {
  const network = mockApi(); await mount();
  expect(rangeRequests).toHaveLength(2); expect(model().summary.count).toBe(80); expect(model().summary.average).toBeCloseTo(146.25);
  expect(model().summary.minimum).toBe(90); expect(model().summary.maximum).toBe(180); expect(model().comparison.previous.count).toBe(30); expect(model().comparison.previous.average).toBeCloseTo(126);
  expect(model().summary.recordedDays).toBe(2); expect(model().summary.contexts.find((entry: { label: string }) => entry.label === "Fasting").count).toBe(50);
  expect(text()).toContain("Based on your recorded readings for this period."); expect(text()).not.toContain("Example data · Illustrative comparison only");
  const bounds = getTrendsBounds({ kind: "Last 7 days" })!;
  expect(rangeRequests[0].searchParams.get("from")).toBe(new Date(getPreviousTrendsBounds(bounds).start).toISOString());
  expect(network.mock.calls.every(([, init]) => (init!.headers as Record<string, string>).Authorization === "Bearer token-trends-account")).toBe(true);
  await act(async () => { glucose.setPreferredUnit("mmol/L"); }); await flush();
  expect(model().summary.average).toBeCloseTo(146.25 / 18); expect(rangeRequests).toHaveLength(2);
  await press("Trends date filter"); await press("Last 30 days");
  expect(model().summary.count).toBe(111); expect(model().comparison.previous.count).toBe(0);
});
it("does not display a partial average or a false empty state after a later page fails", async () => {
  failOlder = true; mockApi(); await mount();
  expect(renderer.root.findAllByType(GlucoseScatterPlot)).toHaveLength(0);
  expect(text()).toContain("Could not load all readings for this period. Try again to see your trends.");
  expect(text()).not.toContain("No glucose measurements recorded for this period.");
  failOlder = false; await press("Try loading trends again");
  expect(model().summary.count).toBe(80); expect(model().summary.average).toBeCloseTo(146.25);
});
it("updates complete range data after creating, editing and deleting a real reading", async () => {
  rows = [row(1, 1, 108)]; mockApi();
  remote = { accountId: mockAccountId, service: createGlucoseBackend({ baseUrl: "https://api.veriwell.test", getAccessToken: async () => `token-${mockAccountId}` }) };
  await mount(); expect(model().summary.count).toBe(1);
  let saved!: Awaited<ReturnType<typeof glucose.submitMeasurement>>;
  await act(async () => { saved = await glucose.submitMeasurement({ value: 180, unit: "mg/dL", measuredAt: new Date().toISOString(), context: "after_meal", source: "manual", tags: [] }); }); await flush();
  expect(model().summary.count).toBe(2); expect(model().summary.average).toBeCloseTo(144);
  await act(async () => { await glucose.updateMeasurement(saved.id, { value: 126 }); }); await flush(); expect(model().summary.average).toBeCloseTo(117);
  await act(async () => { await glucose.deleteMeasurement(saved.id); }); await flush(); expect(model().summary.count).toBe(1); expect(model().summary.average).toBeCloseTo(108);
});
it("never exposes an old account's delayed range response after switching accounts", async () => {
  let finishOld!: (response: Response) => void;
  const network = jest.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
    if ((init!.headers as Record<string, string>).Authorization === "Bearer token-trends-account") return new Promise(resolve => { finishOld = resolve; });
    return { ok: true, status: 200, json: async () => ({ items: [row(9, 1, 90)], next_cursor: null }) } as Response;
  });
  await mount(); expect(renderer.root.findAllByType(GlucoseScatterPlot)).toHaveLength(0);
  mockAccountId = "second-account"; await act(async () => { renderer.update(<App />); }); await flush(); expect(model().summary.average).toBeCloseTo(90);
  await act(async () => { finishOld({ ok: true, status: 200, json: async () => ({ items: [row(1, 1, 270)], next_cursor: "must-not-fetch" }) } as Response); }); await flush();
  expect(model().summary.average).toBeCloseTo(90); expect(network.mock.calls.filter(([, init]) => (init!.headers as Record<string, string>).Authorization === "Bearer token-trends-account")).toHaveLength(1);
});
it("does not substitute sample or incomplete local history when a live session is unavailable", async () => {
  mockSignedIn = false;
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("No session")); await mount();
  expect(renderer.root.findAllByType(GlucoseScatterPlot)).toHaveLength(0);
  expect(text()).toContain("Sign in to view trends from your recorded readings.");
  expect(text()).not.toContain("Example data · Illustrative comparison only"); expect(network).not.toHaveBeenCalled();
});
it("restarts an unfinished range when a new reading is saved during its initial load", async () => {
  rows = [row(1, 1, 108)];
  const normal = mockApi().getMockImplementation()!;
  let finishFirst!: (response: Response) => void, held = false;
  jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const parsed = new URL(String(url));
    if (parsed.searchParams.has("from") && !held) { held = true; return new Promise(resolve => { finishFirst = resolve; }); }
    return normal(url, init);
  });
  remote = { accountId: mockAccountId, service: createGlucoseBackend({ baseUrl: "https://api.veriwell.test", getAccessToken: async () => `token-${mockAccountId}` }) };
  await mount(); expect(renderer.root.findAllByType(GlucoseScatterPlot)).toHaveLength(0);
  await act(async () => { await glucose.submitMeasurement({ value: 180, unit: "mg/dL", measuredAt: new Date().toISOString(), context: "after_meal", source: "manual", tags: [] }); }); await flush();
  expect(model().summary.count).toBe(2); expect(model().summary.average).toBeCloseTo(144);
  await act(async () => { finishFirst({ ok: true, status: 200, json: async () => ({ items: [row(1, 1, 108)], next_cursor: null }) } as Response); }); await flush();
  expect(model().summary.count).toBe(2);
});
