import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { MealTestProvider } from "../meals/__fixtures__/render";
import { UploadControls } from "./components/ImageUpload";
import { prepareImage } from "./services/prepareImage";
import type { ImageApi, ImageUploadOptions, UploadedImage } from "./types";

jest.mock("./services/prepareImage", () => ({ prepareImage: jest.fn(), discardPreparedImage: jest.fn(async () => {}) }));
const photo = { uri: "file:///photo.jpg", width: 4000, height: 3000 };
const prepared = { uri: "file:///prepared.jpg", width: 2048, height: 1536, contentType: "image/jpeg" as const };
const result: UploadedImage = { id: "916da53d-8017-4c77-a1f6-c0d80af4dbe9", width: 2048, height: 1536, content_type: "image/jpeg", size: 1000, status: "uploaded", created_at: "2026-11-25T12:00:00Z" };

it("shows transfer progress, waits for validation, and offers a retry with the same upload ID", async () => {
  jest.mocked(prepareImage).mockResolvedValue(prepared);
  let options: ImageUploadOptions | undefined;
  let reject!: (error: Error) => void;
  let complete!: (image: UploadedImage) => void;
  const upload = jest.fn<ReturnType<ImageApi["upload"]>, Parameters<ImageApi["upload"]>>()
    .mockImplementationOnce((_image, _id, config) => {
      options = config;
      return new Promise((_resolve, fail) => { reject = fail; });
    })
    .mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
  await render(<MealTestProvider><UploadControls photo={photo} accountId="owner" api={{ upload }} /></MealTestProvider>);
  await fireEvent.press(screen.getByRole("button", { name: "Upload photo" }));
  await screen.findByText("Uploading photo: 0%");
  await act(() => options?.onProgress(0.5));
  expect(screen.getByText("Uploading photo: 50%")).toBeTruthy();
  await act(() => options?.onProgress(1));
  expect(screen.getByText("Validating and saving photo…")).toBeTruthy();
  expect(screen.queryByText("Photo uploaded to your account.")).toBeNull();
  await act(async () => { reject(new Error("Connection lost")); });
  const retry = await screen.findByRole("button", { name: "Retry upload" });
  await fireEvent.press(retry);
  await screen.findByText("Uploading photo: 0%");
  expect(upload.mock.calls[0][1]).toBe(upload.mock.calls[1][1]);
  await act(async () => { complete(result); });
  expect(await screen.findByText("Photo uploaded to your account.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Retry upload" })).toBeNull();
});
