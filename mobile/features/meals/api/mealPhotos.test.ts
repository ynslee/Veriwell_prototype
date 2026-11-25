import * as ImagePicker from "expo-image-picker";
import { pickMealPhoto, discardMealPhoto, hasInterruptedMealPhoto } from "./mealPhotos";
import { retainMealPhoto, releaseMealPhoto } from "./mealPhotoFiles";

jest.mock("expo-image-picker", () => ({ getCameraPermissionsAsync: jest.fn(), requestCameraPermissionsAsync: jest.fn(), launchCameraAsync: jest.fn(), launchImageLibraryAsync: jest.fn(), getPendingResultAsync: jest.fn() }));
jest.mock("expo-linking", () => ({ openSettings: jest.fn() }));
jest.mock("./mealPhotoFiles", () => ({ nativePhotoStorage: true, retainMealPhoto: jest.fn(async () => "file:///owned/copy.jpg"), releaseMealPhoto: jest.fn(async () => {}) }));
const permission = (granted: boolean, canAskAgain = true) => ({ granted, canAskAgain, status: granted ? "granted" : "denied", expires: "never" } as ImagePicker.CameraPermissionResponse);
const asset = { uri: "file:///gallery/original.jpg", width: 800, height: 600, mimeType: "image/jpeg" };
beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(ImagePicker.getCameraPermissionsAsync).mockResolvedValue(permission(true));
  jest.mocked(retainMealPhoto).mockResolvedValue("file:///owned/copy.jpg");
  jest.mocked(releaseMealPhoto).mockResolvedValue();
});

it("requests permission before camera capture and retains a temporary copy", async () => {
  jest.mocked(ImagePicker.getCameraPermissionsAsync).mockResolvedValue(permission(false));
  jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue(permission(true));
  jest.mocked(ImagePicker.launchCameraAsync).mockResolvedValue({ canceled: false, assets: [asset] });
  expect(await pickMealPhoto("camera")).toEqual({ status: "selected", photo: { ...asset, uri: "file:///owned/copy.jpg", source: "camera" } });
  expect(ImagePicker.requestCameraPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(retainMealPhoto).toHaveBeenCalledWith(asset.uri);
});
it.each([true, false])("does not open the camera after denied permission (can ask again: %s)", async canAskAgain => {
  jest.mocked(ImagePicker.getCameraPermissionsAsync).mockResolvedValue(permission(false, canAskAgain));
  jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue(permission(false, canAskAgain));
  expect(await pickMealPhoto("camera")).toEqual({ status: canAskAgain ? "denied" : "blocked" });
  expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  expect(ImagePicker.requestCameraPermissionsAsync).toHaveBeenCalledTimes(canAskAgain ? 1 : 0);
});
it("selects an image without requesting broad library or camera access and treats cancellation normally", async () => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: true, assets: null });
  expect(await pickMealPhoto("gallery")).toEqual({ status: "cancelled" });
  expect(ImagePicker.getCameraPermissionsAsync).not.toHaveBeenCalled();
  expect(retainMealPhoto).not.toHaveBeenCalled();
});
it("returns an error on camera failure and handles interrupted Android results", async () => {
  jest.mocked(ImagePicker.launchCameraAsync).mockRejectedValue(new Error("No camera"));
  expect(await pickMealPhoto("camera")).toEqual({ status: "error" });
  jest.mocked(ImagePicker.getPendingResultAsync).mockResolvedValue({ canceled: false, assets: [asset] });
  expect(await hasInterruptedMealPhoto()).toBe(true);
  expect(retainMealPhoto).not.toHaveBeenCalled();
  await discardMealPhoto({ ...asset, source: "gallery" });
  expect(releaseMealPhoto).toHaveBeenCalledWith(asset.uri);
});

it("does not open the camera if the user leaves while granting permission", async () => {
  jest.mocked(ImagePicker.getCameraPermissionsAsync).mockResolvedValue(permission(false));
  let grant!: (value: ImagePicker.CameraPermissionResponse) => void;
  jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockImplementationOnce(() => new Promise(resolve => { grant = resolve; }));
  const controller = new AbortController();
  const pending = pickMealPhoto("camera", controller.signal);
  await Promise.resolve();
  controller.abort(); grant(permission(true));
  expect(await pending).toEqual({ status: "cancelled" });
  expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
});

it("uses existing camera permission without asking again and launches only the camera", async () => {
  jest.mocked(ImagePicker.launchCameraAsync).mockResolvedValue({ canceled: false, assets: [asset] });
  expect(await pickMealPhoto("camera")).toMatchObject({ status: "selected", photo: { source: "camera" } });
  expect(ImagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
  expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();
  expect(ImagePicker.launchCameraAsync).toHaveBeenCalledWith({ mediaTypes: ["images"], exif: false, base64: false });
});

it("retains a gallery selection with single-image options and never checks camera permissions", async () => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [asset] });
  expect(await pickMealPhoto("gallery")).toEqual({ status: "selected", photo: { ...asset, uri: "file:///owned/copy.jpg", source: "gallery" } });
  expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith({ mediaTypes: ["images"], exif: false, base64: false, allowsMultipleSelection: false });
  expect(ImagePicker.getCameraPermissionsAsync).not.toHaveBeenCalled();
  expect(ImagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
  expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  expect(retainMealPhoto).toHaveBeenCalledWith(asset.uri);
});

it.each([{ ...asset, uri: "" }, { ...asset, width: 0 }])("rejects a picker result without usable image metadata: %s", async invalid => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [invalid] });
  expect(await pickMealPhoto("gallery")).toEqual({ status: "error" });
  expect(retainMealPhoto).not.toHaveBeenCalled();
});
