import { uuid } from "expo";
import { mealNameSchema, portionSchema, validateMealTimestamp } from "../schemas/mealEditor";
import { MealCreateSchema, PositiveDecimalSchema } from "../schemas/mealApi";
import { mealWrite } from "./mealMapping";
import { foodPreparation } from "./foodPreparation";
import type { Ingredient, MealDraft as EditorDraft, MealSession, PortionUnit } from "../editorTypes";
import type { CookingMethod, Food, IngredientInput, Meal, MealChanges, MealDraft, NutritionSummary, PortionDefinition, PortionInput } from "../types";

export const mealId = () => uuid.v4();
const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
export function newMeal(): EditorDraft {
  return { id: mealId(), name: "", measuredAt: new Date().toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", ingredients: [], notes: "", symptoms: [], symptomsAnswer: "unanswered" };
}
export function mealMetadataPatch(metadata: { name: string; date: string; time: string }, field: "name" | "date" | "time", originalTimestamp?: string): Partial<EditorDraft> {
  const patch: Partial<EditorDraft> = {};
  const name = mealNameSchema.safeParse(metadata.name);
  if (name.success) patch.name = name.data;
  if (field !== "name") {
    const { timestamp } = validateMealTimestamp(metadata.date, metadata.time, new Date(), originalTimestamp);
    if (timestamp) patch.measuredAt = timestamp;
  }
  return patch;
}
export function defaultDefinition(food: Food) {
  const resolvable = food.portions.filter(row => food.basisUnit === "g" ? row.grams !== null || (row.millilitres !== null && food.densityGPerMl !== null) : row.millilitres !== null || (row.grams !== null && food.densityGPerMl !== null));
  return resolvable.find(row => row.kind === "serving") ?? resolvable[0];
}
export function cookingMethod(food: Food): CookingMethod {
  return foodPreparation(food);
}
export function portionFromFields(amount: string, unit: PortionUnit, definition?: PortionDefinition, multiplier = "1"): PortionInput | null {
  if (!/^\d+(?:[.,]\d+)?$/.test(amount.trim())) return null;
  const normalized = amount.trim().replace(",", ".").replace(/^0+(?=\d)/, "");
  if (!PositiveDecimalSchema.safeParse(normalized).success) return null;
  const quantity = Number(normalized);
  if (!portionSchema.safeParse(quantity).success) return null;
  if (unit === "serving") return definition ? { kind: "defined", definitionId: definition.id, quantity: normalized } : null;
  return definition ? { kind: "defined", definitionId: definition.id, quantity: multiplier, measuredOverride: { kind: "measured", quantity: normalized, unit } }
    : { kind: "measured", quantity: normalized, unit };
}
/** Display-only unit conversion. Canonical resolution and nutrition come from preview/save. */
export function portionGrams(portion: PortionInput, food: Food): number | null {
  if (portion.kind === "defined" && !portion.measuredOverride) {
    const definition = food.portions.find(row => row.id === portion.definitionId);
    if (!definition) return null;
    if (definition.grams !== null) return Number(definition.grams) * Number(portion.quantity);
    return definition.millilitres !== null && food.densityGPerMl !== null ? Number(definition.millilitres) * Number(portion.quantity) * Number(food.densityGPerMl) : null;
  }
  const measured = portion.kind === "measured" ? portion : portion.measuredOverride!;
  const quantity = Number(measured.quantity);
  if (measured.unit === "g") return quantity;
  if (measured.unit === "kg") return quantity * 1000;
  const ml = quantity * (measured.unit === "l" ? 1000 : measured.unit === "dl" ? 100 : 1);
  return food.densityGPerMl === null ? null : ml * Number(food.densityGPerMl);
}
export function upsertMealIngredient(ingredients: Ingredient[], food: Food, portion: PortionInput, method: CookingMethod, ingredientId?: string | null, source: Ingredient["source"] = "manual"): Ingredient[] {
  const original = ingredients.find(item => item.id === ingredientId);
  const item: Ingredient = { id: ingredientId ?? mealId(), food, name: food.name, grams: portionGrams(portion, food), portion, method, source: original?.source ?? source, ...(original?.original ? { original: original.original } : {}) };
  return ingredientId ? ingredients.map(existing => existing.id === ingredientId ? item : existing) : [...ingredients, item];
}
export function removeMealIngredient(ingredients: Ingredient[], id: string) { return ingredients.filter(item => item.id !== id); }
export function photoMealIngredients(foods: Food[]): Ingredient[] {
  return foods.map(food => upsertMealIngredient([], food, defaultDefinition(food) ? { kind: "defined", definitionId: defaultDefinition(food)!.id, quantity: "1" } : { kind: "measured", quantity: "100", unit: food.basisUnit }, cookingMethod(food), undefined, "photo-demo")[0]);
}
export function mergeReviewedPhotoIngredients(ingredients: Ingredient[], suggestions: Ingredient[]) { return [...ingredients.filter(item => item.source !== "photo-demo"), ...suggestions]; }
export function toggleMealSymptom(symptoms: string[], id: string) { return symptoms.includes(id) ? symptoms.filter(value => value !== id) : [...symptoms, id]; }
export function draftFromSavedMeal(meal: Meal): EditorDraft {
  return { id: meal.id, name: meal.name, measuredAt: meal.loggedAt, timezone: meal.timezone, mealType: meal.mealType, notes: meal.notes ?? "", symptoms: meal.symptoms.map(row => row.symptomCode), symptomsAnswer: meal.symptomsAnswer,
    imageIds: [...meal.imageIds], ingredients: meal.ingredients.map(row => ({ id: row.entryId, original: copy(row), name: row.name, grams: row.portion.grams === null ? null : Number(row.portion.grams), portion: copy(row.portion.input), method: row.cookingMethod, source: "manual" })) };
}
export function beginMealEditor(session: MealSession, meal: Meal, mode: "edit" | "reuse"): MealSession {
  const draft = draftFromSavedMeal(meal);
  if (mode === "reuse") {
    draft.id = mealId(); draft.measuredAt = new Date().toISOString(); draft.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    draft.ingredients = draft.ingredients.map(item => ({ ...item, id: mealId() }));
    draft.notes = ""; draft.symptoms = []; draft.symptomsAnswer = "unanswered";
    // These are preview/source IDs; the copy endpoint duplicates retained objects on save.
  }
  return { ...session, draft, editor: { mode, original: meal, previousDraft: session.editor?.previousDraft ?? session.draft } };
}
export function cancelMealEditor(session: MealSession): MealSession {
  const { editor, ...rest } = session;
  return { ...rest, draft: editor?.previousDraft ?? session.draft };
}
export function loadMealSession(): MealSession { return { draft: newMeal(), saved: [], showCalories: false }; }
export function filterSavedMeals(meals: Meal[], query: string): Meal[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return meals.filter(meal => { const searchable = [meal.name, ...meal.ingredients.map(item => item.name)].join(" ").toLowerCase(); return terms.every(term => searchable.includes(term)); });
}
export function ingredientInput(row: Ingredient): IngredientInput {
  const sourceRecordId = row.food?.sourceRecordId ?? row.original?.sourceRecordId;
  if (!sourceRecordId) throw new Error("SOURCE_UNAVAILABLE");
  return { entryId: row.id, sourceRecordId, portion: copy(row.portion), cookingMethod: row.method, cookingNote: row.original?.cookingNote ?? null,
    origin: row.original?.origin ?? (row.food?.source.providerSlug === "user-entered" ? "custom" : "manual_search"), scannedGtin: row.original?.scannedGtin ?? null, suggestionId: null };
}
export function unchangedSnapshot(row: Ingredient) {
  return !!row.original && row.id === row.original.entryId && row.method === row.original.cookingMethod
    && (!row.food || row.food.sourceRecordId === row.original.sourceRecordId) && JSON.stringify(row.portion) === JSON.stringify(row.original.portion.input);
}
export function confirmedDraft(draft: EditorDraft): MealDraft {
  const input: MealDraft = { name: draft.name.trim(), loggedAt: draft.measuredAt, timezone: draft.timezone, mealType: draft.mealType ?? "other", notes: draft.notes.trim() || null,
    symptomsAnswer: draft.symptoms.length ? "reported" : draft.symptomsAnswer, symptoms: draft.symptoms.map(symptomCode => ({ symptomCode })), ingredients: draft.ingredients.map(ingredientInput), imageIds: [...(draft.imageIds ?? [])], analysisReviews: [] };
  if (Date.parse(input.loggedAt) > Date.now()) throw new Error("INVALID_MEAL");
  MealCreateSchema.parse(mealWrite(input));
  return input;
}
export function mealChanges(draft: EditorDraft): MealChanges {
  // A PATCH can preserve deleted-source snapshots without requiring live catalogue records.
  return { name: draft.name.trim(), loggedAt: draft.measuredAt, timezone: draft.timezone, mealType: draft.mealType ?? "other", notes: draft.notes.trim() || null,
    symptomsAnswer: draft.symptoms.length ? "reported" : draft.symptomsAnswer, symptoms: draft.symptoms.map(symptomCode => ({ symptomCode })),
    ingredients: draft.ingredients.map(row => unchangedSnapshot(row) ? { entryId: row.id, reuseSnapshot: true } : ingredientInput(row)),
    imageIds: [...(draft.imageIds ?? [])] };
}
export function mealCopyChanges(draft: EditorDraft): MealChanges {
  return mealChanges({ ...draft, ingredients: draft.ingredients.map(row => {
    const original = row.original;
    return original && unchangedSnapshot({ ...row, id: original.entryId })
      ? { ...row, id: original.entryId }
      : row;
  }) });
}
/** Read the server's frozen values. Never calculate live nutrient totals in the editor. */
export function nutritionDisplay(summary?: NutritionSummary) {
  const macro = (code: string) => summary?.macroSplit.items.find(row => row.componentCode === code);
  return { carbs: macro("CHOAVL")?.grams === null ? null : macro("CHOAVL")?.grams, protein: macro("PROT")?.grams === null ? null : macro("PROT")?.grams, fat: macro("FAT")?.grams === null ? null : macro("FAT")?.grams,
    known: !!summary && summary.macroSplit.items.every(row => row.grams !== null), ratios: ["CHOAVL", "PROT", "FAT"].map(code => macro(code)?.percent ?? null),
    calories: summary?.energyDisplay.value ?? null, energyUnit: summary?.energyDisplay.unit ?? "kcal", gi: summary?.gi };
}
