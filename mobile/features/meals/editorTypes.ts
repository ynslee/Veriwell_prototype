import type { CookingMethod, Food, IngredientSnapshot, Meal, MealDraft as ConfirmedDraft, MealType, PortionInput } from "./types";

/** Unfinished form state. Foods and saved meals use the canonical domain models. */
export type PortionUnit = "g" | "ml" | "serving";
export type MealStep = "log" | "editor" | "search" | "portion" | "photo" | "photo-confirm" | "analysis" | "summary" | "history" | "saved";

export interface Ingredient {
  id: string;
  /** The actual catalogue record; absent until a saved snapshot is opened for editing. */
  food?: Food;
  original?: IngredientSnapshot;
  name: string;
  grams: number | null;
  portion: PortionInput;
  method: CookingMethod;
  source: "manual" | "photo-demo";
}
export interface MealDraft extends Pick<ConfirmedDraft, "timezone" | "symptomsAnswer"> {
  id: string;
  name: string;
  measuredAt: string;
  mealType?: MealType;
  ingredients: Ingredient[];
  notes: string;
  symptoms: string[];
  imageIds?: string[];
}
export interface MealSession {
  draft: MealDraft;
  saved: Meal[];
  showCalories: boolean;
  editor?: { mode: "edit" | "reuse"; original: Meal; previousDraft: MealDraft };
}

/** Temporary device asset, never part of a confirmed backend meal payload. */
export interface LocalMealPhoto {
  uri: string;
  width: number;
  height: number;
  source: "camera" | "gallery";
  mimeType?: string;
}
export type MealPhotoResult = { status: "selected"; photo: LocalMealPhoto }
  | { status: "cancelled" | "denied" | "blocked" | "error" };
export type MealPhotoIssue = "denied" | "blocked" | "error" | "interrupted" | null;
