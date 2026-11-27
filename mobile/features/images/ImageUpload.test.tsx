import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { MealTestProvider } from "../meals/__fixtures__/render";
import { useAuth } from "../auth";
import { ImageUpload, UploadControls } from "./components/ImageUpload";
import { prepareImage, discardPreparedImage } from "./services/prepareImage";
import { createImageApi } from "./services/imageService";
import { ImageApiError } from "./types";
import type { ImageApi, ImageUploadOptions, UploadedImage } from "./types";

jest.mock("./services/prepareImage", () => ({ prepareImage: jest.fn(), discardPreparedImage: jest.fn(async () => {}) }));
jest.mock("../auth", () => ({ useAuth: jest.fn() }));
jest.mock("../../constants/appConfig", () => ({ appConfig: { apiBaseUrl: "https://api.example.test" } }));
jest.mock("./services/imageService", () => ({ createImageApi: jest.fn() }));
const photo = { uri: "file:///photo.jpg", width: 4000, height: 3000 };
const prepared = { uri: "file:///prepared.jpg", width: 2048, height: 1536, contentType: "image/jpeg" as const };
const result: UploadedImage = { id: "916da53d-8017-4c77-a1f6-c0d80af4dbe9", width: 2048, height: 1536, content_type: "image/jpeg", size: 1000, status: "uploaded", created_at: "2026-11-25T12:00:00Z" };
const authenticated = (): ReturnType<typeof useAuth> => ({
  status: "authenticated",
  profile: { id: result.id, email: "owner@example.test", displayName: "Owner", preferredGlucoseUnit: "mmol/L", timezone: "Europe/Helsinki" },
  error: null, clearError: jest.fn(), registerAndSignIn: jest.fn(), signIn: jest.fn(), signOut: jest.fn(),
  getAccessToken: jest.fn(async () => "access"), refreshAccessToken: jest.fn(async () => "refreshed")
});
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(prepareImage).mockReset();
  jest.mocked(createImageApi).mockReset();
  jest.mocked(prepareImage).mockResolvedValue(prepared);
  jest.mocked(discardPreparedImage).mockResolvedValue();
  jest.mocked(useAuth).mockReturnValue(authenticated());
});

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
  expect(screen.queryByText("Photo uploaded. Save the meal to keep it with this photo.")).toBeNull();
  await act(async () => { reject(new Error("Connection lost")); });
  const retry = await screen.findByRole("button", { name: "Retry upload" });
  await fireEvent.press(retry);
  await screen.findByText("Uploading photo: 0%");
  expect(upload.mock.calls[0][1]).toBe(upload.mock.calls[1][1]);
  await act(async () => { complete(result); });
  expect(await screen.findByText("Photo uploaded. Save the meal to keep it with this photo.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Retry upload" })).toBeNull();
});

it("waits for preparation before sending and disables duplicate presses", async () => {
  let finish!: (image: typeof prepared) => void;
  jest.mocked(prepareImage).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const upload = jest.fn<ReturnType<ImageApi["upload"]>, Parameters<ImageApi["upload"]>>().mockResolvedValue(result);
  await render(<MealTestProvider><UploadControls photo={photo} accountId="owner" api={{ upload }} /></MealTestProvider>);
  expect(prepareImage).not.toHaveBeenCalled();
  expect(upload).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("button", { name: "Upload photo" }));
  expect(await screen.findByText("Preparing photo…")).toBeTruthy();
  const button = screen.getByRole("button", { name: "Upload photo" });
  expect(button.props.accessibilityState).toMatchObject({ disabled: true });
  await fireEvent.press(button);
  expect(prepareImage).toHaveBeenCalledTimes(1);
  expect(upload).not.toHaveBeenCalled();
  await act(async () => { finish(prepared); });
  expect(await screen.findByText("Photo uploaded. Save the meal to keep it with this photo.")).toBeTruthy();
  expect(upload).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("button", { name: "Upload photo" })).toBeNull();
});

it("reports the uploaded ID to the meal draft once and preserves success after remount", async () => {
  const upload = jest.fn<ReturnType<ImageApi["upload"]>, Parameters<ImageApi["upload"]>>().mockResolvedValue(result);
  const onUploaded = jest.fn();
  const tree = await render(<MealTestProvider><UploadControls photo={photo} accountId="owner" api={{ upload }} onUploaded={onUploaded} /></MealTestProvider>);
  await fireEvent.press(screen.getByRole("button", { name: "Upload photo" }));
  await screen.findByText("Photo uploaded. Save the meal to keep it with this photo.");
  expect(onUploaded).toHaveBeenCalledTimes(1);
  expect(onUploaded).toHaveBeenCalledWith(result.id);
  await tree.unmount();
  await render(<MealTestProvider><UploadControls photo={photo} accountId="owner" api={{ upload }} uploadedImageId={result.id} /></MealTestProvider>);
  expect(screen.queryByRole("button", { name: "Upload photo" })).toBeNull();
  expect(upload).toHaveBeenCalledTimes(1);
});

it.each([413, 422, 503])("shows the appropriate recovery guidance for HTTP %s", async status => {
  const upload = jest.fn<ReturnType<ImageApi["upload"]>, Parameters<ImageApi["upload"]>>()
    .mockRejectedValue(new ImageApiError("http", status));
  await render(<MealTestProvider><UploadControls photo={photo} accountId="owner" api={{ upload }} /></MealTestProvider>);
  await fireEvent.press(screen.getByRole("button", { name: "Upload photo" }));
  const guidance = status === 503 ? "The photo could not be uploaded. Check your connection and retry."
    : "Use a valid JPEG, PNG, HEIC or WebP image up to 10 MiB. Try a smaller photo.";
  expect(await screen.findByRole("alert")).toHaveTextContent(guidance);
  expect(screen.getByRole("button", { name: "Retry upload" })).toBeTruthy();
  expect(upload).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Photo uploaded. Save the meal to keep it with this photo.")).toBeNull();
});

it.each(["loading", "unauthenticated", "missing-profile"])("hides upload controls for %s", async state => {
  const auth = authenticated();
  jest.mocked(useAuth).mockReturnValue(state === "missing-profile" ? { ...auth, profile: null }
    : { ...auth, status: state as "loading" | "unauthenticated" });
  jest.mocked(createImageApi).mockReturnValue({ upload: jest.fn() });
  await render(<MealTestProvider><ImageUpload photo={photo} /></MealTestProvider>);
  expect(screen.queryByRole("button", { name: "Upload photo" })).toBeNull();
  expect(prepareImage).not.toHaveBeenCalled();
});

it.each(["photo", "account", "sign-out"] as const)("aborts the previous upload on %s change", async change => {
  const auth = authenticated();
  jest.mocked(useAuth).mockReturnValue(auth);
  let options!: ImageUploadOptions;
  const upload = jest.fn<ReturnType<ImageApi["upload"]>, Parameters<ImageApi["upload"]>>()
    .mockImplementationOnce((_image, _id, config) => {
      options = config;
      return new Promise((_resolve, reject) => {
        config.signal.addEventListener("abort", () => reject(new ImageApiError("cancelled")), { once: true });
      });
    }).mockResolvedValue(result);
  jest.mocked(createImageApi).mockReturnValue({ upload });
  const tree = (selected = photo) => <MealTestProvider><ImageUpload photo={selected} /></MealTestProvider>;
  await render(tree());
  expect(createImageApi).toHaveBeenCalledWith({ baseUrl: "https://api.example.test", getAccessToken: auth.getAccessToken, refreshAccessToken: auth.refreshAccessToken });
  await fireEvent.press(screen.getByRole("button", { name: "Upload photo" }));
  await screen.findByText("Uploading photo: 0%");
  expect(options.signal.aborted).toBe(false);
  if (change === "account") jest.mocked(useAuth).mockReturnValue({ ...auth, profile: { ...auth.profile!, id: "ce74e52a-0097-4d54-8756-713bc7c286c8" } });
  if (change === "sign-out") jest.mocked(useAuth).mockReturnValue({ ...auth, status: "unauthenticated", profile: null });
  const nextPhoto = change === "photo" ? { ...photo, uri: "file:///replacement.jpg" } : photo;
  await screen.rerender(tree(nextPhoto));
  expect(options.signal.aborted).toBe(true);
  expect(discardPreparedImage).toHaveBeenCalledWith(prepared.uri);
  if (change === "sign-out") {
    expect(screen.queryByRole("button", { name: "Upload photo" })).toBeNull();
  } else {
    const nextPrepared = { ...prepared, uri: "file:///next-prepared.jpg" };
    jest.mocked(prepareImage).mockResolvedValueOnce(nextPrepared);
    await fireEvent.press(screen.getByRole("button", { name: "Upload photo" }));
    expect(await screen.findByText("Photo uploaded. Save the meal to keep it with this photo.")).toBeTruthy();
    expect(prepareImage).toHaveBeenLastCalledWith(nextPhoto);
    expect(upload.mock.calls[1][0]).toEqual(nextPrepared);
    expect(upload.mock.calls[1][1]).not.toBe(upload.mock.calls[0][1]);
  }
});
