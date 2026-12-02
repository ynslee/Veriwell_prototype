import { useEffect } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createDemoMeals } from "../../fixtures/meals";
import { MealTestProvider, resetMockMeals, settleMeals } from "./__fixtures__/render";
import { createMockMealService } from "./services/mockMealService";
import { useMealFlow, type MealFlow } from "./hooks/useMealFlow";
import { useAuth } from "../auth";
import { prepareImage, discardPreparedImage } from "../images/services/prepareImage";
import { createImageApi } from "../images/services/imageService";
import { MealImageEditor } from "./components/MealImageEditor";
import { PhotoMeal } from "./components/PhotoMeal";
import type { ImageApi, UploadedImage } from "../images/types";

jest.mock("../../constants/appConfig", () => ({ appConfig: { useMocks: false, apiBaseUrl: "https://api.example.test" } }));
jest.mock("./services/mealPhotos", () => jest.requireActual("./__fixtures__/mealPhotos"));
jest.mock("../auth", () => ({ useAuth: jest.fn() }));
jest.mock("../images/services/prepareImage", () => ({ prepareImage: jest.fn(), discardPreparedImage: jest.fn(async () => {}) }));
jest.mock("../images/services/imageService", () => ({ createImageApi: jest.fn() }));
jest.mock("../images/components/MealImages", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return { MealImages: ({ imageIds }: { imageIds: string[] }) => <Text testID="protected-image-ids">{imageIds.join(",")}</Text> };
});

const sourceId = "916da53d-8017-4c77-a1f6-c0d80af4dbe9";
const newId = "ce74e52a-0097-4d54-8756-713bc7c286c8";
const prepared = { uri: "file:///prepared.jpg", width: 2048, height: 1536, contentType: "image/jpeg" as const };
const uploaded: UploadedImage = { id: newId, width: 2048, height: 1536, content_type: "image/jpeg", size: 1000, status: "uploaded", created_at: "2026-11-25T12:00:00Z" };
let model: MealFlow;
let upload: jest.MockedFunction<ImageApi["upload"]>;
const service = createMockMealService("image-editor");
const backend = { accountId: "image-editor", service };
function Body() {
  const current = useMealFlow("image-editor", jest.fn(), backend);
  useEffect(() => { model = current; });
  return current.step === "photo" ? <PhotoMeal model={current} /> : <MealImageEditor model={current} />;
}
async function open(mode: "edit" | "reuse", imageIds = [sourceId]) {
  const source = { ...createDemoMeals()[0], imageIds, imageAnalysisResults: [{ id: newId, imageId: sourceId, imageSha256: "a".repeat(64), backend: "qa-fixture", payload: { foods: ["Rice"] }, status: "current" as const, copiedFromId: null, createdAt: uploaded.created_at }] };
  await render(<MealTestProvider><Body /></MealTestProvider>);
  await settleMeals();
  await act(() => mode === "edit" ? model.editSaved(source) : model.reuse(source));
  return source;
}
beforeEach(() => {
  resetMockMeals();
  jest.clearAllMocks();
  upload = jest.fn<ReturnType<ImageApi["upload"]>, Parameters<ImageApi["upload"]>>().mockResolvedValue(uploaded);
  jest.mocked(createImageApi).mockReturnValue({ upload });
  jest.mocked(prepareImage).mockResolvedValue(prepared);
  jest.mocked(useAuth).mockReturnValue({ status: "authenticated", profile: { id: sourceId, email: "qa@example.test", displayName: "QA", preferredGlucoseUnit: "mmol/L", timezone: "UTC" }, error: null, clearError: jest.fn(), registerAndSignIn: jest.fn(), signIn: jest.fn(), signOut: jest.fn(), getAccessToken: jest.fn(async () => "access"), refreshAccessToken: jest.fn(async () => "refreshed") });
});

it.each(["edit", "reuse"] as const)("uses the original explicit upload/retry path for %s and changes only after confirmation", async mode => {
  const source = await open(mode);
  const ingredients = JSON.stringify(model.session.draft.ingredients);
  expect(screen.getByTestId("protected-image-ids")).toHaveTextContent(sourceId);
  expect(screen.queryByTestId("meal-image-analysis-outdated")).toBeNull();
  expect(upload).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId(`meal-image-change-${sourceId}`));
  expect(screen.getByTestId("meal-image-confirm")).toBeDisabled();
  await fireEvent.press(screen.getByTestId("meal-image-gallery"));
  expect(prepareImage).not.toHaveBeenCalled();
  expect(upload).not.toHaveBeenCalled();
  expect(screen.getByTestId("meal-image-confirm")).toBeDisabled();
  upload.mockRejectedValueOnce(new Error("Offline"));
  await fireEvent.press(screen.getByTestId("meal-image-upload"));
  await screen.findByTestId("meal-image-upload-retry");
  expect(screen.getByTestId("meal-image-confirm")).toBeDisabled();
  expect(model.session.draft.imageIds).toEqual([sourceId]);
  await fireEvent.press(screen.getByTestId("meal-image-upload-retry"));
  await screen.findByText("Photo uploaded. Save the meal to keep it with this photo.");
  expect(upload).toHaveBeenCalledTimes(2);
  expect(upload.mock.calls[0][1]).toBe(upload.mock.calls[1][1]);
  expect(upload.mock.calls[1][0]).toEqual(prepared);
  expect(model.session.draft.imageIds).toEqual([sourceId]);
  await fireEvent.press(screen.getByTestId("meal-image-confirm"));
  expect(model.step).toBe("editor");
  expect(model.session.draft.imageIds).toEqual([newId]);
  expect(screen.getByTestId("protected-image-ids")).toHaveTextContent(newId);
  expect(screen.getByTestId("meal-image-analysis-outdated")).toBeTruthy();
  expect(JSON.stringify(model.session.draft.ingredients)).toBe(ingredients);
  expect(model.analysing).toBe(false);
  expect(model.suggestions).toEqual([]);
  expect(source.imageIds).toEqual([sourceId]);
  expect(discardPreparedImage).toHaveBeenCalledWith(prepared.uri);
});

it("removes every photo while keeping editable ingredients and offers add through the same picker", async () => {
  const source = await open("edit");
  const ingredients = JSON.stringify(model.session.draft.ingredients);
  await fireEvent.press(screen.getByTestId(`meal-image-remove-${sourceId}`));
  expect(screen.getByTestId("meal-image-empty")).toBeTruthy();
  expect(screen.queryByTestId("protected-image-ids")).toBeNull();
  expect(screen.getByTestId("meal-image-analysis-outdated")).toBeTruthy();
  expect(JSON.stringify(model.session.draft.ingredients)).toBe(ingredients);
  expect(model.canSave).toBe(true);
  await fireEvent.press(screen.getByTestId("meal-image-add"));
  await fireEvent.press(screen.getByTestId("meal-image-gallery"));
  await fireEvent.press(screen.getByTestId("meal-image-upload"));
  await screen.findByText("Photo uploaded. Save the meal to keep it with this photo.");
  await fireEvent.press(screen.getByTestId("meal-image-confirm"));
  expect(model.session.draft.imageIds).toEqual([newId]);
  expect(JSON.stringify(model.session.draft.ingredients)).toBe(ingredients);
  expect(source.imageIds).toEqual([sourceId]);
});

it("shows the image-free editor without preparing or uploading anything", async () => {
  await open("reuse", []);
  expect(screen.getByTestId("meal-image-empty")).toBeTruthy();
  expect(screen.getByTestId("meal-image-add")).toBeTruthy();
  expect(model.canSave).toBe(true);
  expect(prepareImage).not.toHaveBeenCalled();
  expect(upload).not.toHaveBeenCalled();
});

it("preserves attachment ordering when replacing one of several photos", async () => {
  await open("reuse", [sourceId, "another-image"]);
  await fireEvent.press(screen.getByTestId(`meal-image-change-${sourceId}`));
  await fireEvent.press(screen.getByTestId("meal-image-gallery"));
  await fireEvent.press(screen.getByTestId("meal-image-upload"));
  await screen.findByText("Photo uploaded. Save the meal to keep it with this photo.");
  await fireEvent.press(screen.getByTestId("meal-image-confirm"));
  expect(model.session.draft.imageIds).toEqual([newId, "another-image"]);
});
