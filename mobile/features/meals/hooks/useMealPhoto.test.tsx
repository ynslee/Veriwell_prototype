import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useMealPhoto } from "./useMealPhoto";
import { discardMealPhoto, hasInterruptedMealPhoto, pickMealPhoto } from "../services/mealPhotos";
import type { MealPhotoResult } from "../editorTypes";
jest.mock("../services/mealPhotos", () => ({ discardMealPhoto: jest.fn(async () => {}), hasInterruptedMealPhoto: jest.fn(async () => false), pickMealPhoto: jest.fn(), openMealCameraSettings: jest.fn(async () => {}) }));
const photo = { uri: "file:///owned/first.jpg", width: 800, height: 600, source: "camera" as const };
let model: ReturnType<typeof useMealPhoto>, renderer: ReactTestRenderer;
const onSelected = jest.fn();
function Harness() { const value = useMealPhoto(onSelected); useEffect(() => { model = value; }); return null; }
beforeEach(async () => { jest.clearAllMocks(); jest.mocked(hasInterruptedMealPhoto).mockResolvedValue(false); await act(async () => { renderer = create(<Harness />); }); });
afterEach(() => act(() => renderer.unmount()));
it("preserves the old photo on cancellation or denial and cleans copies on replacement/remove", async () => {
  jest.mocked(pickMealPhoto).mockResolvedValueOnce({ status: "selected", photo });
  await act(async () => { await model.choose("camera"); });
  jest.mocked(pickMealPhoto).mockResolvedValueOnce({ status: "cancelled" }).mockResolvedValueOnce({ status: "blocked" });
  await act(async () => { await model.choose("camera"); });
  expect(model.photo).toEqual(photo); expect(discardMealPhoto).not.toHaveBeenCalled();
  await act(async () => { await model.choose("camera"); });
  expect(model.issue).toBe("blocked"); expect(model.photo).toEqual(photo);
  const replacement = { ...photo, uri: "file:///owned/new.jpg" };
  jest.mocked(pickMealPhoto).mockResolvedValueOnce({ status: "selected", photo: replacement });
  await act(async () => { await model.choose("camera"); });
  expect(discardMealPhoto).toHaveBeenCalledWith(photo);
  act(() => model.remove()); expect(discardMealPhoto).toHaveBeenCalledWith(replacement); expect(model.photo).toBeNull();
});
it("blocks duplicate launches and discards a late photo after leaving its screen", async () => {
  let resolve!: (result: MealPhotoResult) => void;
  jest.mocked(pickMealPhoto).mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  let pending!: Promise<void>;
  act(() => { pending = model.choose("camera"); });
  await act(async () => { await model.choose("camera"); });
  expect(pickMealPhoto).toHaveBeenCalledTimes(1);
  act(() => model.cancelPending());
  await act(async () => { resolve({ status: "selected", photo }); await pending; });
  expect(model.photo).toBeNull(); expect(onSelected).not.toHaveBeenCalled(); expect(discardMealPhoto).toHaveBeenCalledWith(photo);
});
it("discards a camera result arriving after unmount", async () => {
  let resolve!: (result: MealPhotoResult) => void;
  jest.mocked(pickMealPhoto).mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  let pending!: Promise<void>; act(() => { pending = model.choose("gallery"); });
  act(() => renderer.unmount());
  await act(async () => { resolve({ status: "selected", photo }); await pending; });
  expect(onSelected).not.toHaveBeenCalled(); expect(discardMealPhoto).toHaveBeenCalledWith(photo);
});
