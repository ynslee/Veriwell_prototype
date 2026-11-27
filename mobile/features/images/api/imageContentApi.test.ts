import { createImageContentApi } from "./imageContentApi";
import { storeContent } from "./storedContent";

jest.mock("./storedContent", () => ({ storeContent: jest.fn() }));
const id = "916da53d-8017-4c77-a1f6-c0d80af4dbe9";
const release = jest.fn(async () => {});
const response = (status: number) => ({ ok: status === 200, status } as Response);
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(storeContent).mockResolvedValue({ uri: "file:///private-image", release });
});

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
