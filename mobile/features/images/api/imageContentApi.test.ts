import { createImageContentApi } from "./imageContentApi";
import { storeContent } from "./storedContent";

jest.mock("./storedContent", () => ({ storeContent: jest.fn() }));
const id = "916da53d-8017-4c77-a1f6-c0d80af4dbe9";
const release = jest.fn(async () => {});
const response = (status: number) => ({ ok: status === 200, status } as Response);
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(storeContent).mockReset().mockResolvedValue({ uri: "file:///private-image", release });
});
afterEach(() => jest.useRealTimers());

it("fetches protected content with bearer auth and no HTTP cache", async () => {
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValue(response(200));
  const api = createImageContentApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", fetchImpl });
  const loaded = await api.load(id, new AbortController().signal);
  expect(fetchImpl).toHaveBeenCalledWith(`https://api.example.test/api/v1/images/${id}/content`, expect.objectContaining({
    headers: { Authorization: "Bearer access" }, cache: "no-store"
  }));
  expect(loaded.uri).toBe("file:///private-image");
  await loaded.release(); expect(release).toHaveBeenCalledTimes(1);
});

it("refreshes an expired token once before accepting image bytes", async () => {
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValueOnce(response(401)).mockResolvedValueOnce(response(200));
  const refresh = jest.fn(async () => "new");
  const api = createImageContentApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "old", refreshAccessToken: refresh, fetchImpl });
  await api.load(id, new AbortController().signal);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(fetchImpl.mock.calls[1][1]?.headers).toEqual({ Authorization: "Bearer new" });
  expect(storeContent).toHaveBeenCalledTimes(1);
});

it.each([401, 404, 503])("does not retain bytes from HTTP %s", async status => {
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValue(response(status));
  const api = createImageContentApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", fetchImpl });
  await expect(api.load(id, new AbortController().signal)).rejects.toMatchObject({ status });
  expect(storeContent).not.toHaveBeenCalled();
});

it("does not send a request after account-scope cancellation during token lookup", async () => {
  let finish!: (token: string) => void;
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  const controller = new AbortController();
  const api = createImageContentApi({ baseUrl: "https://api.example.test", getAccessToken: () => new Promise(resolve => { finish = resolve; }), fetchImpl });
  const pending = api.load(id, controller.signal);
  const rejected = expect(pending).rejects.toMatchObject({ kind: "cancelled" });
  controller.abort(); finish("other-account-token");
  await rejected;
  expect(fetchImpl).not.toHaveBeenCalled();
});

it("releases a local copy completed after cancellation", async () => {
  let finish!: (content: { uri: string; release: typeof release }) => void;
  jest.mocked(storeContent).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValue(response(200));
  const controller = new AbortController();
  const api = createImageContentApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", fetchImpl });
  const pending = api.load(id, controller.signal);
  const rejected = expect(pending).rejects.toMatchObject({ kind: "cancelled" });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  controller.abort(); finish({ uri: "file:///late-image", release });
  await rejected;
  expect(release).toHaveBeenCalledTimes(1);
});

it.each([null, "still-expired"])("stops authentication replay after refresh returns %s", async refreshed => {
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValue(response(401));
  const refresh = jest.fn(async () => refreshed);
  const api = createImageContentApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "expired", refreshAccessToken: refresh, fetchImpl });
  await expect(api.load(id, new AbortController().signal)).rejects.toMatchObject({ kind: "authentication", status: 401 });
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(fetchImpl).toHaveBeenCalledTimes(refreshed ? 2 : 1);
  expect(storeContent).not.toHaveBeenCalled();
});

it("rejects missing authentication before fetching or retaining content", async () => {
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  const api = createImageContentApi({ baseUrl: "https://api.example.test", getAccessToken: async () => null, fetchImpl });
  await expect(api.load(id, new AbortController().signal)).rejects.toMatchObject({ kind: "authentication", status: 401 });
  expect(fetchImpl).not.toHaveBeenCalled();
  expect(storeContent).not.toHaveBeenCalled();
});

it("aborts an in-flight content fetch at the timeout and clears its timer", async () => {
  jest.useFakeTimers();
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockImplementation((_url, config) => new Promise((_resolve, reject) => {
    config?.signal?.addEventListener("abort", () => reject(new Error("Aborted")), { once: true });
  }));
  const api = createImageContentApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", fetchImpl });
  const pending = api.load(id, new AbortController().signal);
  const rejected = expect(pending).rejects.toMatchObject({ kind: "timeout" });
  await Promise.resolve();
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(120_000);
  await rejected;
  expect(fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(true);
  expect(storeContent).not.toHaveBeenCalled();
  expect(jest.getTimerCount()).toBe(0);
});

it("does not fetch another account's content after cancellation during refresh", async () => {
  let finish!: (token: string) => void;
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValue(response(401));
  const refresh = jest.fn(() => new Promise<string>(resolve => { finish = resolve; }));
  const controller = new AbortController();
  const api = createImageContentApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "expired", refreshAccessToken: refresh, fetchImpl });
  const pending = api.load(id, controller.signal);
  const rejected = expect(pending).rejects.toMatchObject({ kind: "cancelled" });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  expect(refresh).toHaveBeenCalledTimes(1);
  controller.abort(); finish("new-account-token");
  await rejected;
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  expect(storeContent).not.toHaveBeenCalled();
});

it.each(["fetch", "cache"])("maps a %s failure to a network error without returning content", async stage => {
  const error = new Error("Unavailable");
  const fetchImpl = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValue(response(200));
  if (stage === "fetch") fetchImpl.mockRejectedValue(error);
  else jest.mocked(storeContent).mockRejectedValueOnce(error);
  const api = createImageContentApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", fetchImpl });
  await expect(api.load(id, new AbortController().signal)).rejects.toMatchObject({ kind: "network" });
  expect(storeContent).toHaveBeenCalledTimes(stage === "cache" ? 1 : 0);
});
