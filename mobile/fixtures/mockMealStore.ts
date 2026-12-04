import type { CustomFood, Food, Meal, MealRevision, NutritionDisplayPreferences, Symptom } from "../features/meals/types";
import { createDemoMeals, demoFoods } from "./meals";
import { mockDailyCarbohydrateLimitGrams } from "./today";

export const copyMock = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
export interface MockMealStore {
  foods: Food[];
  meals: Meal[];
  revisions: Map<string, MealRevision[]>;
  customFoods: CustomFood[];
  customSymptoms: Symptom[];
  saves: Map<string, { payload: string; meal: Meal }>;
  preferences: NutritionDisplayPreferences;
  sequence: number;
  dailyCarbohydrateLimitGrams: string | null;
}
const accounts = new Map<string, MockMealStore>();
export function mockMealStore(accountId: string): MockMealStore {
  let store = accounts.get(accountId);
  if (!store) {
    const meals = createDemoMeals();
    store = { foods: copyMock(demoFoods), meals, customFoods: [], customSymptoms: [], saves: new Map(), sequence: 1000, dailyCarbohydrateLimitGrams: mockDailyCarbohydrateLimitGrams,
      revisions: new Map(meals.map(meal => [meal.id, [{ meal: copyMock(meal), action: "created", actorId: accountId, savedAt: meal.createdAt, changeReason: null, changedPaths: [] }]])),
      preferences: { componentCodes: ["CHOAVL", "PROT", "FAT"], showMacroSplit: true, showGi: true, showIngredientBreakdown: false, energyUnit: "kcal", revision: 1, updatedAt: null } };
    accounts.set(accountId, store);
  }
  return store;
}
export function resetMockMeals(): void { accounts.clear(); }
