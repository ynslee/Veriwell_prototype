import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Image, Text as NativeText, TextInput } from "react-native";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { useMealFlow, type MealFlow } from "../hooks/useMealFlow";
import { MealTestProvider, settleMeals, resetMockMeals } from "../__fixtures__/render";
import { pickMealPhoto, openMealCameraSettings } from "../__fixtures__/mealPhotos";
import { ConfirmPhotoMeal, PhotoMeal, PhotoReview } from "./PhotoMeal";

jest.mock("../services/mealPhotos", () => jest.requireActual("../__fixtures__/mealPhotos"));

jest.mock("../../../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
let model: MealFlow;
let renderer: ReactTestRenderer;
function Harness() { return <MealTestProvider><Body /></MealTestProvider>; }
function Body() {
  const current = useMealFlow("photo-review-test", jest.fn());
  useEffect(() => { model = current; });
  return current.step === "photo-confirm" ? <ConfirmPhotoMeal model={current} />
    : current.step === "analysis" ? <PhotoReview model={current} /> : <PhotoMeal model={current} />;
}
const button = (label: string) => renderer.root.findAllByType(PrimaryButton).find(node => node.props.label === label)!;
function press(label: string) { act(() => button(label).props.onPress()); }
const text = () => renderer.root.findAllByType(NativeText).map(node => node.props.children);
beforeEach(() => resetMockMeals());
afterEach(() => { act(() => renderer?.unmount()); jest.useRealTimers(); });
async function openConfirmation() {
  await act(async () => { renderer = create(<Harness />); });
  await settleMeals();
  jest.useFakeTimers();
  act(() => model.go("photo"));
  expect(button("Try demo analysis").props.disabled).toBe(true);
  await act(async () => { await button("Choose from gallery").props.onPress(); });
  expect(renderer.root.findAllByType(Image)).toHaveLength(1);
  press("Try demo analysis");
  expect(model.step).toBe("photo-confirm");
  expect(renderer.root.findAllByType(Image)).toHaveLength(1);
}

it("requires an editable description before confirming and stages results without saving", async () => {
  await openConfirmation();
  expect(model.suggestions).toEqual([]);
  act(() => renderer.root.findByType(TextInput).props.onChangeText("   "));
  expect(button("Confirm & analyze").props.disabled).toBe(true);
  await act(async () => { await model.analyse(); });
  expect(model.step).toBe("photo-confirm");
  const description = "Brown rice and chicken, check the avocado portion.";
  act(() => renderer.root.findByType(TextInput).props.onChangeText(description));
  expect(button("Confirm & analyze").props.disabled).toBe(false);
  await act(async () => {
    button("Confirm & analyze").props.onPress();
    await jest.advanceTimersByTimeAsync(500);
  });
  expect(model.step).toBe("analysis");
  expect(text()).toContain(description);
  expect(model.suggestions).toHaveLength(3);
  expect(model.session.draft.ingredients).toEqual([]);
  expect(model.session.saved).toHaveLength(2);
  act(() => model.back());
  expect(model.step).toBe("photo-confirm");
  expect(renderer.root.findByType(TextInput).props.value).toBe(description);
});

it("retakes from results and clears old description when another photo is selected", async () => {
  await openConfirmation();
  await act(async () => {
    button("Confirm & analyze").props.onPress();
    await jest.advanceTimersByTimeAsync(500);
  });
  press("Retake photo");
  press("New photo & re-analyse");
  expect(model.step).toBe("photo");
  expect(model.photo).not.toBeNull();
  expect(model.suggestions).toHaveLength(3);
  await act(async () => { await button("Retake photo").props.onPress(); });
  expect(model.suggestions).toEqual([]);
  expect(renderer.root.findByType(TextInput).props.value).toBe("A bowl of brown rice with grilled chicken breast and sliced avocado.");
  act(() => model.back());
  expect(model.step).toBe("photo");
});

it("ignores an in-flight analysis after retaking the photo", async () => {
  await openConfirmation();
  press("Confirm & analyze");
  expect(model.analysing).toBe(true);
  expect(button("Confirm & analyze").props.disabled).toBe(true);
  press("Retake photo");
  press("New photo & re-analyse");
  await act(async () => { await jest.advanceTimersByTimeAsync(500); });
  expect(model.step).toBe("photo");
  expect(model.suggestions).toEqual([]);
  expect(model.analysing).toBe(false);
});

it.each(["photo-confirm", "analysis"])("can replace only the photo from %s and preserve edits", async origin => {
  await openConfirmation();
  act(() => model.setPhotoDescription("My corrected description"));
  if (origin === "analysis") {
    await act(async () => { button("Confirm & analyze").props.onPress(); await jest.advanceTimersByTimeAsync(500); });
    act(() => model.setSuggestions(items => items.slice(0, 2)));
  }
  const before = JSON.stringify(model.suggestions);
  press("Retake photo");
  expect(model.retakeOpen).toBe(true);
  expect(model.step).toBe(origin);
  press("Cancel");
  expect(model.retakeOpen).toBe(false);
  expect(model.photoDescription).toBe("My corrected description");
  press("Retake photo");
  press("Retake photo only");
  expect(model.step).toBe("photo");
  expect(model.replacingPhotoOnly).toBe(true);
  await act(async () => { await button("Retake photo").props.onPress(); });
  expect(model.step).toBe(origin);
  expect(model.photoDescription).toBe("My corrected description");
  expect(JSON.stringify(model.suggestions)).toBe(before);
  expect(model.analysing).toBe(false);
});

it("preserves the old image and review after cancelling a replacement camera", async () => {
  await openConfirmation();
  act(() => model.setPhotoDescription("Keep these edits"));
  const original = model.photo;
  press("Retake photo"); press("Retake photo only");
  jest.mocked(pickMealPhoto).mockResolvedValueOnce({ status: "cancelled" });
  await act(async () => { await model.takePhoto(); });
  expect(model.photo).toEqual(original);
  expect(model.photoDescription).toBe("Keep these edits");
  act(() => model.back());
  expect(model.step).toBe("photo-confirm");
  expect(model.photo).toEqual(original);
});

it.each(["denied", "blocked"] as const)("shows %s camera guidance and offers Settings only when blocked", async issue => {
  await act(async () => { renderer = create(<Harness />); });
  await settleMeals();
  jest.mocked(openMealCameraSettings).mockClear();
  jest.mocked(pickMealPhoto).mockResolvedValueOnce({ status: issue });
  await act(async () => { await button("Take photo").props.onPress(); });
  expect(model.photo).toBeNull();
  expect(text()).toContain(issue === "blocked"
    ? "Camera access is off. Enable it in Settings, choose a photo, or log manually."
    : "Camera access was denied. Tap Take photo to try again, choose a photo, or log manually.");
  if (issue === "blocked") {
    await act(async () => { await button("Open settings").props.onPress(); });
    expect(openMealCameraSettings).toHaveBeenCalledTimes(1);
  } else {
    expect(button("Open settings")).toBeUndefined();
    expect(openMealCameraSettings).not.toHaveBeenCalled();
  }
});
