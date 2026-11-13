import { createGlucoseEntriesApi } from "../api/glucoseEntriesApi";
import { createGlucoseRangeLease, createGlucoseRangeService } from "./glucoseRange";
import type { GlucoseEntryResponse } from "../schemas/glucoseApi";

const range = { from: "2026-10-01T00:00:00Z", to: "2026-10-15T00:00:00Z" };
const reading = (index: number): GlucoseEntryResponse => ({ id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`, value: 108, unit: "mg/dL", context: "fasting", measured_at: "2026-10-10T12:00:00Z", note: null, source: "manual", tag_ids: [], created_at: "2026-10-10T12:00:00Z", updated_at: "2026-10-10T12:00:00Z" });
const response = (items: GlucoseEntryResponse[], next_cursor: string | null = null) => ({ ok: true, status: 200, json: async () => ({ items, next_cursor }) }) as Response;
const service = (fetchImpl: typeof fetch) => createGlucoseRangeService(createGlucoseEntriesApi({ baseUrl: "https://api.veriwell.test", getAccessToken: async () => "token", fetchImpl }));
afterEach(() => jest.restoreAllMocks());

it("reads every bounded cursor page, deduplicates IDs and does not resolve unrelated tags", async () => {
  const fetcher = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
    .mockResolvedValueOnce(response(Array.from({ length: 100 }, (_, i) => reading(i + 1)), "older +/cursor"))
    .mockResolvedValueOnce(response([reading(100), reading(101)]));
  const result = await service(fetcher).read(range);
  expect(result).toHaveLength(101); expect(fetcher).toHaveBeenCalledTimes(2);
  const url = new URL(String(fetcher.mock.calls[1][0]));
  expect(url.pathname).toBe("/api/v1/glucose-entries"); expect(url.searchParams.get("limit")).toBe("100");
  expect(url.searchParams.get("from")).toBe(range.from); expect(url.searchParams.get("to")).toBe("2026-10-15T00:00:00.000Z");
  expect(url.searchParams.get("cursor")).toBe("older +/cursor");
  expect(result[0]).toMatchObject({ value: 108, unit: "mg/dL", context: "fasting" });
});
it("fails the entire range when a later page fails instead of returning partial statistics", async () => {
  const fetcher = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValueOnce(response([reading(1)], "older")).mockRejectedValueOnce(new Error("Disconnected"));
  await expect(service(fetcher).read(range)).rejects.toMatchObject({ kind: "network" });
  expect(fetcher).toHaveBeenCalledTimes(2);
});
it("detects a repeated cursor without continuing indefinitely", async () => {
  const fetcher = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValue(response([reading(1)], "repeat"));
  await expect(service(fetcher).read(range)).rejects.toMatchObject({ kind: "invalid_response" }); expect(fetcher).toHaveBeenCalledTimes(2);
});
it("caps the current period at the read's start time and excludes future or out-of-range rows", async () => {
  const now = Date.parse("2026-10-10T12:00:00Z"); jest.spyOn(Date, "now").mockReturnValue(now);
  const rows = [{ ...reading(1), measured_at: "2026-09-30T12:00:00Z" }, { ...reading(2), measured_at: "2026-10-10T11:59:00Z" }, { ...reading(3), measured_at: "2026-10-10T13:00:00Z" }];
  const fetcher = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValue(response(rows));
  expect((await service(fetcher).read(range)).map(row => row.id)).toEqual([reading(2).id]);
  expect(new URL(String(fetcher.mock.calls[0][0])).searchParams.get("to")).toBe("2026-10-10T12:00:00.001Z");
});
it("stops pagination when its query is cancelled", async () => {
  const controller = new AbortController();
  const fetcher = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockImplementation(async () => { controller.abort(); return response([reading(1)], "older"); });
  await expect(service(fetcher).read(range, controller.signal)).rejects.toMatchObject({ name: "AbortError" }); expect(fetcher).toHaveBeenCalledTimes(1);
});
it("rejects a token that resolves after its account activation has ended", async () => {
  let finish!: (value: string) => void;
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  const lease = createGlucoseRangeLease({ baseUrl: "https://api.veriwell.test", getAccessToken: () => new Promise(resolve => { finish = resolve; }), fetchImpl });
  lease.activate(); const pending = lease.service.read(range); lease.deactivate(); lease.activate(); finish("old-token");
  await expect(pending).rejects.toMatchObject({ kind: "authentication" }); expect(fetchImpl).not.toHaveBeenCalled(); lease.deactivate();
});
