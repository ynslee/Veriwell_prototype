import type { Food } from "../types";
import { demoFoods } from "../../../fixtures/meals";
import { copyMock } from "../../../fixtures/mockMealStore";

export { demoFoods } from "../../../fixtures/meals";
export { copyMock, mockMealStore, resetMockMeals } from "../../../fixtures/mockMealStore";
/** Simulation is exposed by the UI only in mock mode; no upload or analysis API exists. */
export async function analyseDemoPhoto(fail = false): Promise<Food[]> {
  await new Promise(resolve => setTimeout(resolve, 500));
  if (fail) throw new Error("DEMO_ANALYSIS_FAILED");
  return copyMock([demoFoods[0], demoFoods[3], demoFoods[4]]);
}
