import { createImageApi, ImageApiError } from "./imageApi";
import { imageBody } from "./imageBody";

jest.mock("./imageBody", () => ({ imageBody: jest.fn(async () => new FormData()) }));
const prepared = { uri: "file:///prepared.jpg", width: 2048, height: 1024, contentType: "image/jpeg" as const };
const id = "916da53d-8017-4c77-a1f6-c0d80af4dbe9";
const result = { id, width: 2048, height: 1024, content_type: "image/jpeg", size: 1000, status: "uploaded", created_at: "2026-11-25T12:00:00Z" };

class FakeXHR {
  status = 201;
  responseText = JSON.stringify(result);
  timeout = 0;
  headers: Record<string, string> = {};
  upload = { onprogress: null as ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null };
  onload: (() => void) | null = null;
  onloadend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;
  open = jest.fn();
  send = jest.fn();
  abort = jest.fn(() => { this.onabort?.(); this.onloadend?.(); });
  setRequestHeader(name: string, value: string) { this.headers[name] = value; }
  finish() { this.onload?.(); this.onloadend?.(); }
}
const flush = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
beforeEach(() => { jest.mocked(imageBody).mockReset().mockResolvedValue(new FormData()); });

it("sends authenticated multipart with a stable upload ID and waits for validated metadata", async () => {
  const xhr = new FakeXHR(), onProgress = jest.fn();
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", createXHR: () => xhr as unknown as XMLHttpRequest });
  const pending = api.upload(prepared, id, { signal: new AbortController().signal, onProgress });
  await flush();
  expect(xhr.open).toHaveBeenCalledWith("POST", "https://api.example.test/api/v1/images");
  expect(xhr.headers).toEqual({ Authorization: "Bearer access", Accept: "application/json", "Idempotency-Key": id });
  expect(xhr.send).toHaveBeenCalledWith(expect.any(FormData));
  expect(imageBody).toHaveBeenCalledWith(prepared);
  expect(xhr.timeout).toBe(120_000);
  xhr.upload.onprogress?.({ lengthComputable: true, loaded: 1000, total: 2000 });
  expect(onProgress).toHaveBeenCalledWith(0.5);
  xhr.finish();
  await expect(pending).resolves.toEqual(result);
});

it("refreshes authentication once and preserves the upload ID and body", async () => {
  const first = new FakeXHR(), second = new FakeXHR(); first.status = 401;
  const factory = jest.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
  const refresh = jest.fn(async () => "new-access");
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "old", refreshAccessToken: refresh, createXHR: factory });
  const pending = api.upload(prepared, id, { signal: new AbortController().signal, onProgress: jest.fn() });
  await flush(); first.finish(); await flush();
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(second.headers.Authorization).toBe("Bearer new-access");
  expect(second.headers["Idempotency-Key"]).toBe(id);
  expect(second.send.mock.calls[0]).toEqual(first.send.mock.calls[0]);
  second.finish(); await expect(pending).resolves.toEqual(result);
});

it.each(["network", "timeout", "http", "invalid_response", "cancelled"] as const)("reports %s failure without accepting the upload", async kind => {
  const xhr = new FakeXHR(), controller = new AbortController();
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", createXHR: () => xhr as unknown as XMLHttpRequest });
  const pending = api.upload(prepared, id, { signal: controller.signal, onProgress: jest.fn() });
  const expectation = expect(pending).rejects.toMatchObject({ kind });
  await flush();
  if (kind === "network") xhr.onerror?.();
  if (kind === "timeout") xhr.ontimeout?.();
  if (kind === "http") { xhr.status = 503; xhr.finish(); }
  if (kind === "invalid_response") { xhr.responseText = "{}"; xhr.finish(); }
  if (kind === "cancelled") controller.abort();
  await expectation;
});

it("does not read a file or send bytes when already cancelled", async () => {
  jest.mocked(imageBody).mockClear();
  const controller = new AbortController(); controller.abort();
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access" });
  await expect(api.upload(prepared, id, { signal: controller.signal, onProgress: jest.fn() })).rejects.toBeInstanceOf(ImageApiError);
  expect(imageBody).not.toHaveBeenCalled();
});

it("ignores unknown-length progress and clamps computable fractions", async () => {
  const xhr = new FakeXHR(), onProgress = jest.fn();
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", createXHR: () => xhr as unknown as XMLHttpRequest, timeoutMs: 2500 });
  const pending = api.upload(prepared, id, { signal: new AbortController().signal, onProgress });
  await flush();
  xhr.upload.onprogress?.({ lengthComputable: false, loaded: 10, total: 20 });
  xhr.upload.onprogress?.({ lengthComputable: true, loaded: 10, total: 0 });
  expect(onProgress).not.toHaveBeenCalled();
  xhr.upload.onprogress?.({ lengthComputable: true, loaded: -10, total: 20 });
  xhr.upload.onprogress?.({ lengthComputable: true, loaded: 30, total: 20 });
  expect(onProgress.mock.calls).toEqual([[0], [1]]);
  expect(xhr.timeout).toBe(2500);
  xhr.finish();
  await expect(pending).resolves.toEqual(result);
});

it("rejects missing authentication before reading the prepared file", async () => {
  const createXHR = jest.fn();
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => null, createXHR });
  await expect(api.upload(prepared, id, { signal: new AbortController().signal, onProgress: jest.fn() }))
    .rejects.toMatchObject({ kind: "authentication", status: 401 });
  expect(imageBody).not.toHaveBeenCalled();
  expect(createXHR).not.toHaveBeenCalled();
});

it.each([null, "refreshed"])("ends an authentication failure after one refresh returning %s", async refreshed => {
  const first = new FakeXHR(), second = new FakeXHR();
  first.status = second.status = 401;
  const createXHR = jest.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
  const refresh = jest.fn(async () => refreshed);
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "expired", refreshAccessToken: refresh, createXHR });
  const pending = api.upload(prepared, id, { signal: new AbortController().signal, onProgress: jest.fn() });
  const rejected = expect(pending).rejects.toMatchObject({ kind: "authentication", status: 401 });
  await flush(); first.finish(); await flush();
  if (refreshed) second.finish();
  await rejected;
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(createXHR).toHaveBeenCalledTimes(refreshed ? 2 : 1);
  expect(imageBody).toHaveBeenCalledTimes(1);
});

it.each([
  [413, "http"], [422, "http"], [503, "http"]
] as const)("preserves HTTP %s for UI error mapping", async (status, kind) => {
  const xhr = new FakeXHR(); xhr.status = status;
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", createXHR: () => xhr as unknown as XMLHttpRequest });
  const pending = api.upload(prepared, id, { signal: new AbortController().signal, onProgress: jest.fn() });
  const rejected = expect(pending).rejects.toMatchObject({ kind, status });
  await flush(); xhr.finish(); await rejected;
});

it.each([
  "not JSON",
  JSON.stringify({ ...result, width: 0 }),
  JSON.stringify({ ...result, status: "complete" }),
  JSON.stringify({ ...result, id: "not-a-uuid" }),
  JSON.stringify({ ...result, created_at: "yesterday" })
])("rejects a successful HTTP response with invalid metadata: %s", async responseText => {
  const xhr = new FakeXHR(); xhr.responseText = responseText;
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", createXHR: () => xhr as unknown as XMLHttpRequest });
  const pending = api.upload(prepared, id, { signal: new AbortController().signal, onProgress: jest.fn() });
  const rejected = expect(pending).rejects.toMatchObject({ kind: "invalid_response", status: 201 });
  await flush(); xhr.finish(); await rejected;
});

it("does not replay a transfer when cancelled during token refresh", async () => {
  const xhr = new FakeXHR(); xhr.status = 401;
  let finishRefresh!: (token: string) => void;
  const refresh = jest.fn(() => new Promise<string>(resolve => { finishRefresh = resolve; }));
  const createXHR = jest.fn(() => xhr as unknown as XMLHttpRequest);
  const controller = new AbortController();
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "expired", refreshAccessToken: refresh, createXHR });
  const pending = api.upload(prepared, id, { signal: controller.signal, onProgress: jest.fn() });
  const rejected = expect(pending).rejects.toMatchObject({ kind: "cancelled" });
  await flush(); xhr.finish(); await flush();
  expect(refresh).toHaveBeenCalledTimes(1);
  controller.abort(); finishRefresh("new-access"); await rejected;
  expect(createXHR).toHaveBeenCalledTimes(1);
});
