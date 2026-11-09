import { appConfig } from "../../../constants/appConfig";

import { demoFoods } from "../api/mockMeals";
import { amountInGrams, convertPortion, hasDemoGi, loadMealSession, nutrients, resetMealMocks, saveMeal, upsertMealIngredient, photoMealIngredients, mergeReviewedPhotoIngredients, mealMetadataPatch, createCustomMealFood } from "./meals";
import { validMealTimestamp } from "../schema/meal";
import type { Ingredient } from "../types";
jest.mock("../../../constants/appConfig", () => ({ appConfig: { useMocks: false } }));

beforeEach(() => { resetMealMocks(); });
afterEach(() => jest.restoreAllMocks());

const ingredient = (index: number, grams: number): Ingredient => ({ id: String(index), food: demoFoods[index], grams, method: demoFoods[index].method, source: "manual" });
describe("meal frontend domain", () => {
  it("preserves mass across supported unit changes and rejects invalid portions", () => {
    const rice = demoFoods[0];
    const serving = convertPortion("125.7", "g", "serving", rice)!;
    expect(amountInGrams(serving, "serving", rice)).toBeCloseTo(125.7, 10);
    expect(Number(convertPortion(serving, "serving", "g", rice))).toBeCloseTo(125.7, 10);
    for (const invalid of ["", "0", "-1", "Infinity", "1e4", "10abc", "10001"]) expect(amountInGrams(invalid, "g", rice)).toBeNull();
    expect(amountInGrams("1", "serving", { ...rice, servingGrams: undefined })).toBeNull();
  });
  it("scales macros by grams and does not report complete totals for custom foods", () => {
    const result = nutrients([ingredient(0, 200)]);
    expect(result.carbs).toBe(46); expect(result.protein).toBe(5.4);
    expect(result.ratios.reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    const unknown = ingredient(0, 50); unknown.food = { ...unknown.food, carbs: null };
    expect(nutrients([unknown]).known).toBe(false);
  });
  it("only labels the exact fixture recipe as demo GI and never calculates GI", () => {
    const recipe = [ingredient(0, 150), ingredient(3, 100), ingredient(4, 50)];
    expect(hasDemoGi(recipe)).toBe(true);
    expect(hasDemoGi([...recipe, ingredient(0, 150)])).toBe(false);
    expect(hasDemoGi([ingredient(0, 151), ...recipe.slice(1)])).toBe(false);
  });
  it("creates a fresh preview every time without retaining input", () => {
    const first = loadMealSession("test-account");
    first.draft.name = "Private meal";
    first.draft.symptoms = ["fatigue"];
    first.showCalories = true;
    const second = loadMealSession("test-account");
    expect(second.draft.name).toBe("");
    expect(second.draft.symptoms).toEqual([]);
    expect(second.showCalories).toBe(false);
    expect(second.saved).toHaveLength(0);
  });
  it("rejects invalid calendar dates and future times", () => {
    expect(validMealTimestamp("31-02-2026", "12:30")).toBeNull();
    expect(validMealTimestamp("06-11-2099", "12:30")).toBeNull();
    expect(validMealTimestamp("05-11-2026", "99:99")).toBeNull();
    expect(validMealTimestamp("05-11-2020", "12:30")).not.toBeNull();
  });
  it("updates ingredient portions without changing their identity, source, or original draft", () => {
    const manual = ingredient(0, 150);
    const original = [{ ...manual, source: "photo-demo" as const }];
    const updated = upsertMealIngredient(original, manual.food, 175, "steamed", manual.id);
    expect(updated[0]).toMatchObject({ id: manual.id, grams: 175, method: "steamed", source: "photo-demo" });
    expect(original[0].grams).toBe(150);
    const added = upsertMealIngredient(updated, demoFoods[3], 100, "grilled");
    expect(added).toHaveLength(2);
    expect(added[1].id).not.toBe(manual.id);
    expect(added[1].source).toBe("manual");
  });
  it("replaces reviewed photo suggestions while retaining manual foods", () => {
    const manual = ingredient(0, 150);
    const suggestions = photoMealIngredients([demoFoods[3], demoFoods[4]]);
    const firstReview = mergeReviewedPhotoIngredients([manual], suggestions);
    const secondReview = mergeReviewedPhotoIngredients(firstReview, suggestions.slice(0, 1));
    expect(secondReview.map(item => item.food.id)).toEqual(["brown-rice", "chicken"]);
    expect(firstReview).toHaveLength(3);
    expect(suggestions[0]).toMatchObject({ grams: 100, method: "grilled", source: "photo-demo" });
  });
  it("normalizes valid metadata and custom foods without replacing timestamps on name edits", () => {
    const metadata = { name: "  Lunch  ", date: "05-11-2020", time: "12:30" };
    expect(mealMetadataPatch(metadata, "name")).toEqual({ name: "Lunch" });
    expect(mealMetadataPatch({ ...metadata, date: "31-02-2020" }, "date")).toEqual({ name: "Lunch" });
    expect(createCustomMealFood("  Lentil soup  ")).toMatchObject({ name: "Lentil soup", custom: true, carbs: null, protein: null, fat: null });
    expect(createCustomMealFood(" ")).toBeNull();
  });
});

 it("seeds two independent example meals only in mock mode", () => {
  const mockMode = jest.replaceProperty(appConfig, "useMocks", true);
  try {
    const first = loadMealSession("test-account");
    const second = loadMealSession("test-account");
    expect(first.saved).toHaveLength(2);
    expect(first.saved[0].name).toBe("Rice & chicken bowl");
    expect(hasDemoGi(first.saved[0].ingredients)).toBe(true);
    expect(first.saved.every(meal => Date.parse(meal.measuredAt) <= Date.now())).toBe(true);
    first.saved[0].ingredients[0].food.name = "Changed";
    expect(second.saved[0].ingredients[0].food.name).toBe("Brown rice, cooked");
    expect(first.draft.ingredients).toHaveLength(0);
  } finally {
    mockMode.restore();
  }
  expect(loadMealSession("test-account").saved).toHaveLength(0);
});

it("saves validated records, updates IDs in place, isolates accounts, and resets to fixture copies", async () => {
  jest.replaceProperty(appConfig, "useMocks", true);
  const session = loadMealSession("alice");
  const initialCount = session.saved.length;
  session.draft = { ...session.draft, name: "Lunch", mealType: "lunch", ingredients: [ingredient(0, 150)], notes: "Enjoyed it", symptoms: ["fatigue"] };
  const first = await saveMeal("alice", session);
  expect(loadMealSession("alice").saved).toHaveLength(initialCount + 1);
  expect(loadMealSession("bob").saved).toHaveLength(initialCount);
  const edited = await saveMeal("alice", { ...first.session, draft: { ...session.draft, name: "Updated lunch" } });
  expect(edited.meal).toMatchObject({ id: first.meal.id, savedAt: first.meal.savedAt, mealType: "lunch", notes: "Enjoyed it", symptoms: ["fatigue"] });
  expect(loadMealSession("alice").saved).toHaveLength(initialCount + 1);
  edited.meal.ingredients[0].food.name = "Changed outside repository";
  expect(loadMealSession("alice").saved[0].ingredients[0].food.name).toBe("Brown rice, cooked");
  await expect(saveMeal("alice", { ...session, draft: { ...session.draft, ingredients: [] } })).rejects.toThrow("INVALID_MEAL");
  await expect(saveMeal("alice", { ...session, draft: { ...session.draft, measuredAt: "2099-01-01T00:00:00Z" } })).rejects.toThrow("INVALID_MEAL");
  resetMealMocks();
  expect(loadMealSession("alice").saved).toHaveLength(initialCount);
});
it("never saves mock meals in real mode", async () => {
  const session = loadMealSession("real-account");
  session.draft = { ...session.draft, name: "Lunch", ingredients: [ingredient(0, 150)] };
  await expect(saveMeal("real-account", session)).rejects.toThrow("MOCK_MODE_REQUIRED");
  expect(loadMealSession("real-account").saved).toEqual([]);
});
