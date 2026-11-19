import * as FileSystem from "expo-file-system/legacy";
import { retainMealPhoto, releaseMealPhoto } from "./mealPhotoFiles.native";
jest.mock("expo-file-system/legacy", () => ({ cacheDirectory: "file:///cache/", makeDirectoryAsync: jest.fn(async () => {}), copyAsync: jest.fn(async () => {}), deleteAsync: jest.fn(async () => {}) }));
beforeEach(() => jest.clearAllMocks());
it("copies selected images into app-owned cache and never deletes a gallery original", async () => {
  const uri = await retainMealPhoto("file:///photos/original.heic");
  expect(uri).toMatch(/^file:\/\/\/cache\/meal-photos\/[^/]+\.heic$/);
  expect(FileSystem.copyAsync).toHaveBeenCalledWith({ from: "file:///photos/original.heic", to: uri });
  await releaseMealPhoto("file:///photos/original.heic");
  await releaseMealPhoto("file:///cache/meal-photos/../other-file.jpg");
  expect(FileSystem.deleteAsync).not.toHaveBeenCalled();
  await releaseMealPhoto(uri);
  expect(FileSystem.deleteAsync).toHaveBeenCalledWith(uri, { idempotent: true });
});
