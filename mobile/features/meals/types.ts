export type PortionUnit = "g" | "serving";
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export type MealStep = "log" | "editor" | "search" | "portion" | "photo" | "analysis" | "summary" | "history" | "saved";
export interface Food {
  id: string;
  name: string;
  servingGrams?: number;
  carbs: number | null;
  protein: number | null;
  fat: number | null;
  method: string;
  custom?: boolean;
}
export interface Ingredient { id: string; food: Food; grams: number; method: string; source: "manual" | "photo-demo" }
export interface MealDraft {
  id: string;
  name: string;
  measuredAt: string;
  mealType?: MealType;
  ingredients: Ingredient[];
  notes: string;
  symptoms: string[];
}
export interface SavedMeal extends MealDraft { savedAt: string; updatedAt?: string }
export interface MealSession { draft: MealDraft; saved: SavedMeal[]; showCalories: boolean; editor?: { mode: "edit" | "reuse"; previousDraft: MealDraft } }
