import { analyseDemoPhoto, newMockMealId, canSaveMockMeals, readMockMealRecords, resetMockMeals, searchDemoFoods, upsertMockMeal, writeMockCaloriePreference, deleteMockMeal } from "../api/mockMeals";
import { customFoodNameSchema, mealDraftSchema, mealNameSchema, portionSchema, validMealTimestamp } from "../schema/meal";
import type { Food, Ingredient, MealDraft, MealSession, PortionUnit, SavedMeal } from "../types";

export const mealId = newMockMealId;
export function newMeal(): MealDraft {
  return { id: mealId(), name: "", measuredAt: new Date().toISOString(), ingredients: [], notes: "", symptoms: [] };
}
export function mealMetadataPatch(metadata: { name: string; date: string; time: string }, field: "name" | "date" | "time"): Partial<MealDraft> {
  const patch: Partial<MealDraft> = {};
  const name = mealNameSchema.safeParse(metadata.name);
  if (name.success) patch.name = name.data;
  const measuredAt = validMealTimestamp(metadata.date, metadata.time);
  if (measuredAt && field !== "name") patch.measuredAt = measuredAt;
  return patch;
}
export function upsertMealIngredient(ingredients: Ingredient[], food: Food, grams: number, method: string, ingredientId?: string | null, source: Ingredient["source"] = "manual"): Ingredient[] {
  const original = ingredients.find(item => item.id === ingredientId);
  const item: Ingredient = { id: ingredientId ?? mealId(), food, grams, method, source: original?.source ?? source };
  return ingredientId ? ingredients.map(existing => existing.id === ingredientId ? item : existing) : [...ingredients, item];
}
export function removeMealIngredient(ingredients: Ingredient[], id: string): Ingredient[] {
  return ingredients.filter(item => item.id !== id);
}
export function photoMealIngredients(foods: Food[]): Ingredient[] {
  return foods.map(food => ({ id: mealId(), food, grams: food.servingGrams ?? 100, method: food.method, source: "photo-demo" }));
}
export function mergeReviewedPhotoIngredients(ingredients: Ingredient[], suggestions: Ingredient[]): Ingredient[] {
  // Re-review replaces photo suggestions while preserving manually entered foods.
  return [...ingredients.filter(item => item.source !== "photo-demo"), ...suggestions];
}
export function createCustomMealFood(name: string): Food | null {
  const parsed = customFoodNameSchema.safeParse(name);
  return parsed.success ? { id: mealId(), name: parsed.data, method: "other", custom: true, carbs: null, protein: null, fat: null } : null;
}
export function toggleMealSymptom(symptoms: string[], id: string): string[] {
  return symptoms.includes(id) ? symptoms.filter(value => value !== id) : [...symptoms, id];
}
export function draftFromSavedMeal(meal: SavedMeal): MealDraft {
  const { savedAt: _savedAt, ...draft } = meal;
  return { ...draft, ingredients: draft.ingredients.map(item => ({ ...item, food: { ...item.food } })), symptoms: [...draft.symptoms] };
}
export function beginMealEditor(session: MealSession, meal: SavedMeal, mode: "edit" | "reuse"): MealSession {
  const draft = draftFromSavedMeal(meal);
  if (mode === "reuse") {
    draft.id = mealId();
    draft.measuredAt = new Date().toISOString();
    draft.ingredients = draft.ingredients.map(item => ({ ...item, id: mealId() }));
    // Feelings and observations belong to the original eating occasion.
    draft.notes = "";
    draft.symptoms = [];
  }
  return { ...session, draft, editor: { mode, previousDraft: session.editor?.previousDraft ?? session.draft } };
}
export function cancelMealEditor(session: MealSession): MealSession {
  const { editor, ...rest } = session;
  return { ...rest, draft: editor?.previousDraft ?? session.draft };
}
export function loadMealSession(accountId: string): MealSession {
  return { draft: newMeal(), ...readMockMealRecords(accountId) };
}
export const canSaveMeals = canSaveMockMeals;
export const resetMealMocks = resetMockMeals;
export const setMealCaloriePreference = writeMockCaloriePreference;
export const deleteSavedMeal = deleteMockMeal;
export function filterSavedMeals(meals: SavedMeal[], query: string): SavedMeal[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return meals.filter(meal => {
    const searchable = [meal.name, ...meal.ingredients.map(item => item.food.name)].join(" ").toLowerCase();
    return terms.every(term => searchable.includes(term));
  });
}
export async function saveMeal(accountId: string, session: MealSession): Promise<{ meal: SavedMeal; session: MealSession }> {
  const parsed = mealDraftSchema.safeParse(session.draft);
  if (!parsed.success) throw new Error("INVALID_MEAL");
  const existing = readMockMealRecords(accountId).saved.find(item => item.id === parsed.data.id);
  const now = new Date().toISOString();
  const meal: SavedMeal = { ...parsed.data, savedAt: existing?.savedAt ?? now, updatedAt: now };
  const records = await upsertMockMeal(accountId, meal);
  return { meal: records.saved[0], session: { ...cancelMealEditor(session), ...records } };
}
export const searchFoods = searchDemoFoods;
export const analysePhoto = analyseDemoPhoto;
export function amountInGrams(amount: string, unit: PortionUnit, food: Food) {
  if (!/^\d+(?:[.,]\d+)?$/.test(amount.trim())) return null;
  const quantity = Number(amount.replace(",", "."));
  if (unit === "serving" && !food.servingGrams) return null;
  const grams = quantity * (unit === "serving" ? food.servingGrams! : 1);
  return portionSchema.safeParse(grams).success ? grams : null;
}
export function convertPortion(amount: string, from: PortionUnit, to: PortionUnit, food: Food) {
  const grams = amountInGrams(amount, from, food);
  return grams === null ? null : String(grams / (to === "serving" ? food.servingGrams ?? 1 : 1));
}
export function nutrients(ingredients: Ingredient[]) {
  const known = ingredients.every(i => [i.food.carbs, i.food.protein, i.food.fat].every(v => v !== null));
  const total = { carbs: 0, protein: 0, fat: 0 };
  for (const item of ingredients) for (const key of ["carbs", "protein", "fat"] as const) total[key] += (item.food[key] ?? 0) * item.grams / 100;
  const sum = total.carbs + total.protein + total.fat;
  return { ...total, known, ratios: [total.carbs, total.protein, total.fat].map(value => sum ? value / sum * 100 : 0), calories: total.carbs * 4 + total.protein * 4 + total.fat * 9 };
}
// A fixed demo scenario, deliberately NOT a clinical GI calculation.
export function hasDemoGi(ingredients: Ingredient[]) {
  const expected: Record<string, number> = { "brown-rice": 150, chicken: 100, avocado: 50 };
  return ingredients.length === 3 && new Set(ingredients.map(i => i.food.id)).size === 3
    && ingredients.every(i => expected[i.food.id] === i.grams);
}
