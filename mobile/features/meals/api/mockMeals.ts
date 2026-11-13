import type { CustomFood, Food, Meal, MealRevision, NutritionDisplayPreferences } from "../types";
import { createDemoMeals, demoFoods } from "../../../fixtures/meals";

export { demoFoods } from "../../../fixtures/meals";
export const copyMock = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
export interface MockMealStore {
  foods: Food[];
  meals: Meal[];
  revisions: Map<string, MealRevision[]>;
  customFoods: CustomFood[];
  saves: Map<string, { payload: string; meal: Meal }>;
  preferences: NutritionDisplayPreferences;
  sequence: number;
}
const accounts = new Map<string, MockMealStore>();
export function mockMealStore(accountId: string): MockMealStore {
  let store = accounts.get(accountId);
  if (!store) {
    const meals = createDemoMeals();
    store = { foods: copyMock(demoFoods), meals, customFoods: [], saves: new Map(), sequence: 1000,
      revisions: new Map(meals.map(meal => [meal.id, [{ meal: copyMock(meal), action: "created", actorId: accountId, savedAt: meal.createdAt, changeReason: null, changedPaths: [] }]])),
      preferences: { componentCodes: ["CHOAVL", "PROT", "FAT"], showMacroSplit: true, showGi: true, showIngredientBreakdown: false, energyUnit: "kcal", revision: 1, updatedAt: null } };
    accounts.set(accountId, store);
  }
  return store;
}
export function resetMockMeals(): void { accounts.clear(); }
/** Simulation is exposed by the UI only in mock mode; no upload or analysis API exists. */
export async function analyseDemoPhoto(fail = false): Promise<Food[]> {
  await new Promise(resolve => setTimeout(resolve, 500));
  if (fail) throw new Error("DEMO_ANALYSIS_FAILED");
  return copyMock([demoFoods[0], demoFoods[3], demoFoods[4]]);
}
