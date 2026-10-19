import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { QueryClient } from "@tanstack/react-query";
import { GlucoseTestProvider } from "../../../test-utils/GlucoseTestProvider";
import { useGlucose } from "./GlucoseProvider";
import type { GlucoseRemoteBackend } from "../services/glucoseHistory";
import type { GlucoseMeasurement } from "../types";

const first: GlucoseMeasurement = {
  id: "first", value: 112.125, unit: "mg/dL", context: "fasting", source: "manual", tags: [],
  measuredAt: "2026-10-16T08:30:00Z", createdAt: "2026-10-16T08:35:00Z", updatedAt: "2026-10-16T08:35:00Z"
};
const older = { ...first, id: "older", measuredAt: "2026-10-15T08:30:00Z" };
const newer = { ...first, id: "newer", measuredAt: "2026-10-17T08:30:00Z" };
let renderer: ReactTestRenderer;
let state: ReturnType<typeof useGlucose>;
function Probe() {
  const current = useGlucose();
  useEffect(() => { state = current; });
  return null;
}
const tick = () => new Promise<void>(resolve => setTimeout(resolve, 0));
async function render(remote: GlucoseRemoteBackend) {
  await act(async () => { renderer = create(<GlucoseTestProvider remote={remote}><Probe /></GlucoseTestProvider>); });
  await act(async () => { await tick(); });
}
afterEach(async () => { await act(async () => renderer.unmount()); });

it("loads server history without demo records and follows the next cursor", async () => {
  const listPage = jest.fn()
    .mockResolvedValueOnce({ measurements: [first], nextCursor: "cursor-2" })
    .mockResolvedValueOnce({ measurements: [first, older], nextCursor: null });
  await render({ accountId: "user-a", service: { listPage, submit: jest.fn() } });
  expect(state.measurements).toEqual([first]);
  expect(state.hasMoreHistory).toBe(true);
  await act(async () => { await state.loadMoreHistory(); await tick(); });
  expect(state.measurements).toEqual([first, older]);
  expect(listPage.mock.calls[1][0]).toBe("cursor-2");
  expect(state.hasMoreHistory).toBe(false);
  expect(() => state.updateMeasurement(first.id, { value: 120 })).toThrow("not connected");
  expect(() => state.deleteMeasurement(first.id)).toThrow("not connected");
});

it("exposes a read failure without pretending that history is empty or loading mock records", async () => {
  const listPage = jest.fn().mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce({ measurements: [first], nextCursor: null });
  await render({ accountId: "user-a", service: { listPage, submit: jest.fn() } });
  expect(state.historyLoading).toBe(false);
  expect(state.historyError).toBe("Offline");
  expect(state.measurements).toEqual([]);
  expect(listPage).toHaveBeenCalledTimes(1);
  await act(async () => { await state.refreshHistory(); await tick(); });
  expect(state.measurements).toEqual([first]);
  expect(state.historyError).toBeNull();
});

it("refreshes history only after a completed write and retains its success if refresh fails", async () => {
  const listPage = jest.fn().mockResolvedValueOnce({ measurements: [first], nextCursor: null })
    .mockRejectedValueOnce(new Error("Refresh unavailable"));
  const submit = jest.fn().mockResolvedValue(newer);
  await render({ accountId: "user-a", service: { listPage, submit } });
  await act(async () => { await expect(state.submitMeasurement(newer)).resolves.toEqual(newer); await tick(); });
  expect(submit).toHaveBeenCalledTimes(1);
  expect(listPage).toHaveBeenCalledTimes(2);
  expect(state.measurements).toEqual([newer, first]);
  expect(state.historyError).toBe("Refresh unavailable");
});

it("does not repopulate a disposed account cache when a pending save finishes", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  let complete!: (value: GlucoseMeasurement) => void;
  const remote = {
    accountId: "user-a",
    service: {
      listPage: jest.fn().mockResolvedValue({ measurements: [first], nextCursor: null }),
      submit: jest.fn(() => new Promise<GlucoseMeasurement>(resolve => { complete = resolve; }))
    }
  };
  await act(async () => { renderer = create(<GlucoseTestProvider client={client} remote={remote}><Probe /></GlucoseTestProvider>); });
  await act(async () => { await tick(); });
  const pending = state.submitMeasurement(newer);
  await act(async () => renderer.unmount());
  await act(async () => { complete(newer); await pending; });
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});
