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

it("sends authenticated multipart with a stable upload ID and waits for validated metadata", async () => {
  const xhr = new FakeXHR(), onProgress = jest.fn();
  const api = createImageApi({ baseUrl: "https://api.example.test", getAccessToken: async () => "access", createXHR: () => xhr as unknown as XMLHttpRequest });
  const pending = api.upload(prepared, id, { signal: new AbortController().signal, onProgress });
  await flush();
  expect(xhr.open).toHaveBeenCalledWith("POST", "https://api.example.test/api/v1/images");
  expect(xhr.headers).toEqual({ Authorization: "Bearer access", Accept: "application/json", "Idempotency-Key": id });
  expect(xhr.send).toHaveBeenCalledWith(expect.any(FormData));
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
