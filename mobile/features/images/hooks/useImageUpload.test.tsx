import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { MealTestProvider } from "../../meals/__fixtures__/render";
import { prepareImage, discardPreparedImage } from "../services/prepareImage";
import { useImageUpload } from "./useImageUpload";
import type { ImageApi, ImageUploadOptions, UploadedImage } from "../types";

jest.mock("../services/prepareImage", () => ({ prepareImage: jest.fn(), discardPreparedImage: jest.fn(async () => {}) }));
const photo = { uri: "file:///original.jpg", width: 4000, height: 3000 };
const prepared = { uri: "file:///prepared.jpg", width: 2048, height: 1536, contentType: "image/jpeg" as const };
const uploaded: UploadedImage = { id: "916da53d-8017-4c77-a1f6-c0d80af4dbe9", width: 2048, height: 1536, content_type: "image/jpeg", size: 1000, status: "uploaded", created_at: "2026-11-25T12:00:00Z" };
let model: ReturnType<typeof useImageUpload>;
let renderer: ReactTestRenderer;
const send = jest.fn<ReturnType<ImageApi["upload"]>, Parameters<ImageApi["upload"]>>();
const api: ImageApi = { upload: send };
function Harness() { const current = useImageUpload(photo, api, "owner"); useEffect(() => { model = current; }); return null; }
beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  send.mockReset();
  jest.mocked(prepareImage).mockReset();
  jest.mocked(prepareImage).mockResolvedValue(prepared);
  jest.mocked(discardPreparedImage).mockResolvedValue();
  await act(async () => { renderer = create(<MealTestProvider><Harness /></MealTestProvider>); });
});
afterEach(async () => {
  await act(async () => { renderer.unmount(); await jest.runOnlyPendingTimersAsync(); });
  jest.useRealTimers();
});

it("retries with the same prepared bytes and upload ID, and blocks duplicate submissions", async () => {
  send.mockRejectedValueOnce(new Error("Connection lost")).mockResolvedValueOnce(uploaded);
  await act(async () => { model.upload(); model.upload(); });
  expect(send).toHaveBeenCalledTimes(1);
  await act(async () => { await jest.runOnlyPendingTimersAsync(); });
  await act(async () => { model.upload(); });
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[0][1]).toBe(send.mock.calls[1][1]);
  expect(send.mock.calls[1][0]).toEqual(prepared);
  expect(prepareImage).toHaveBeenCalledTimes(1);
});

it("allows a manual retry after preparation fails without sending or retrying automatically", async () => {
  const failure = new Error("Decode failed");
  jest.mocked(prepareImage).mockRejectedValueOnce(failure).mockResolvedValueOnce(prepared);
  send.mockResolvedValue(uploaded);
  await act(async () => { model.upload(); await jest.runOnlyPendingTimersAsync(); });
  expect(model.error).toBe(failure);
  expect(model.pending).toBe(false);
  expect(prepareImage).toHaveBeenCalledTimes(1);
  expect(send).not.toHaveBeenCalled();
  await act(async () => { model.upload(); await jest.runOnlyPendingTimersAsync(); });
  expect(model.image).toEqual(uploaded);
  expect(send).toHaveBeenCalledTimes(1);
  expect(prepareImage).toHaveBeenCalledTimes(2);
  await act(async () => { model.upload(); await jest.runOnlyPendingTimersAsync(); });
  expect(send).toHaveBeenCalledTimes(1);
});

it("aborts upload and discards prepared cache files on unmount", async () => {
  let config: ImageUploadOptions | undefined;
  send.mockImplementation((_image, _id, options) => {
    config = options;
    return new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () => reject(new Error("Cancelled")), { once: true });
    });
  });
  await act(async () => { model.upload(); });
  expect(config?.signal.aborted).toBe(false);
  act(() => renderer.unmount());
  expect(config?.signal.aborted).toBe(true);
  expect(discardPreparedImage).toHaveBeenCalledWith(prepared.uri);
});

it("discards a prepared file arriving after the controls unmount without uploading it", async () => {
  let finish!: (value: typeof prepared) => void;
  jest.mocked(prepareImage).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => { model.upload(); });
  act(() => renderer.unmount());
  await act(async () => { finish(prepared); });
  expect(send).not.toHaveBeenCalled();
  expect(discardPreparedImage).toHaveBeenCalledWith(prepared.uri);
});
