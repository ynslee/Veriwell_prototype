import { uuid } from "expo";
import type { Food, SavedMeal } from "../types";

import { appConfig } from "../../../constants/appConfig";
import { createDemoMeals, demoFoods, manualFoodExamples } from "../../../fixtures/meals";

export { demoFoods } from "../../../fixtures/meals";

const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
export const newMockMealId = (): string => uuid.v4();
export async function searchDemoFoods(query: string): Promise<Food[]> {
  const term = query.trim().toLowerCase();
  return copy(term ? demoFoods.filter(food => food.name.toLowerCase().includes(term)) : manualFoodExamples);
}
export async function analyseDemoPhoto(fail = false): Promise<Food[]> {
  await new Promise(resolve => setTimeout(resolve, 500));
  if (fail) throw new Error("DEMO_ANALYSIS_FAILED");
  return copy([demoFoods[0], demoFoods[3], demoFoods[4]]);
}

export const initialSavedMeals = () => appConfig.useMocks ? createDemoMeals() : [];

interface MockMealRecords { saved: SavedMeal[]; showCalories: boolean }
const accounts = new Map<string, MockMealRecords>();
export const canSaveMockMeals = () => appConfig.useMocks;
export function readMockMealRecords(accountId: string): MockMealRecords {
  if (!appConfig.useMocks) return { saved: [], showCalories: false };
  if (!accounts.has(accountId)) accounts.set(accountId, { saved: initialSavedMeals(), showCalories: false });
  return copy(accounts.get(accountId)!);
}
export async function upsertMockMeal(accountId: string, meal: SavedMeal): Promise<MockMealRecords> {
  if (!appConfig.useMocks) throw new Error("MOCK_MODE_REQUIRED");
  const records = readMockMealRecords(accountId);
  records.saved = [copy(meal), ...records.saved.filter(item => item.id !== meal.id)];
  accounts.set(accountId, copy(records));
  return records;
}
export async function writeMockCaloriePreference(accountId: string, showCalories: boolean): Promise<void> {
  if (!appConfig.useMocks) return;
  accounts.set(accountId, { ...readMockMealRecords(accountId), showCalories });
}
export async function deleteMockMeal(accountId: string, mealId: string): Promise<MockMealRecords> {
  if (!appConfig.useMocks) throw new Error("MOCK_MODE_REQUIRED");
  const records = readMockMealRecords(accountId);
  records.saved = records.saved.filter(meal => meal.id !== mealId);
  accounts.set(accountId, copy(records));
  return records;
}
/** Reset between tests; a full JavaScript reload also recreates this repository. */
export function resetMockMeals(): void { accounts.clear(); }

