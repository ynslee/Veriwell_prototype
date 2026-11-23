import type { LocalMealPhoto, MealPhotoResult } from "../editorTypes";
let sequence = 0;
export const pickMealPhoto = jest.fn(async (source: LocalMealPhoto["source"]): Promise<MealPhotoResult> => ({
  status: "selected" as const,
  // eslint-disable-next-line design-system/no-numeric-sizes -- Synthetic picker image dimensions are metadata, not UI geometry.
  photo: { uri: `file:///test-photo-${++sequence}.jpg`, width: 800, height: 600, source }
}));
export const discardMealPhoto = jest.fn(async (_photo: LocalMealPhoto) => {});
export const hasInterruptedMealPhoto = jest.fn(async () => false);
export const openMealCameraSettings = jest.fn(async () => {});
