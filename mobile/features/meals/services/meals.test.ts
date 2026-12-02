import { createDemoMeals, demoFoods } from "../../../fixtures/meals";
import { validateMealTimestamp } from "../schemas/mealEditor";
import { getMeasurementDateTimeInputs } from "../../../utils/date";
import { beginMealEditor, cancelMealEditor, confirmedDraft, defaultDefinition, draftFromSavedMeal, loadMealSession, mealChanges, mealCopyChanges, mealMetadataPatch, newMeal, nutritionDisplay, portionFromFields, portionGrams, upsertMealIngredient } from "./meals";

it("keeps uploaded IDs in saves and inherited source IDs in reusable drafts for server copying", () => {
  const id = "916da53d-8017-4c77-a1f6-c0d80af4dbe9";
  const ingredients = upsertMealIngredient([], demoFoods[0], { kind: "measured", quantity: "100", unit: "g" }, "raw");
  const draft = { ...newMeal(), name: "Photo meal", ingredients, imageIds: [id] };
  expect(confirmedDraft(draft).imageIds).toEqual([id]);
  expect(mealChanges(draft).imageIds).toEqual([id]);
  const meal = { ...createDemoMeals()[0], imageIds: [id] };
  expect(draftFromSavedMeal(meal).imageIds).toEqual([id]);
  expect(beginMealEditor(loadMealSession(), meal, "edit").draft.imageIds).toEqual([id]);
  const reused = beginMealEditor(loadMealSession(), meal, "reuse");
  expect(reused.draft.imageIds).toEqual([id]);
  expect(reused.draft.imageIds).not.toBe(meal.imageIds);
  reused.draft.imageIds!.splice(0, 1);
  expect(meal.imageIds).toEqual([id]);
});

it("copies frozen ingredients using source entry IDs even when catalogue IDs are unavailable", () => {
  const source = createDemoMeals()[0];
  source.ingredients[0].foodId = null;
  source.ingredients[0].sourceRecordId = null;
  const before = JSON.stringify(source);
  const { draft } = beginMealEditor(loadMealSession(), source, "reuse");
  expect(draft.ingredients[0].id).not.toBe(source.ingredients[0].entryId);
  const changes = mealCopyChanges(draft);
  expect(changes.ingredients).toEqual(source.ingredients.map(row => ({ entryId: row.entryId, reuseSnapshot: true })));
  draft.ingredients[0].original!.nutrients[0].per100Value = "999";
  expect(JSON.stringify(source)).toBe(before);
});

it.each(["keep", "replace", "remove"])("keeps edited portions in a copy with %s image", imageMode => {
  const source = { ...createDemoMeals()[0], imageIds: ["source-image"] };
  const before = JSON.stringify(source);
  const { draft } = beginMealEditor(loadMealSession(), source, "reuse");
  const row = draft.ingredients[0];
  const ingredients = upsertMealIngredient(draft.ingredients, demoFoods[0], { kind: "measured", quantity: "175", unit: "g" }, "steamed", row.id);
  const imageIds = imageMode === "keep" ? draft.imageIds : imageMode === "replace" ? ["new-image"] : [];
  const changes = mealCopyChanges({ ...draft, ingredients, imageIds });
  expect(changes.imageIds).toEqual(imageIds);
  expect(changes.ingredients?.[0]).toMatchObject({ entryId: row.id, portion: { kind: "measured", quantity: "175", unit: "g" }, cookingMethod: "steamed" });
  expect(changes.ingredients?.slice(1)).toEqual(source.ingredients.slice(1).map(item => ({ entryId: item.entryId, reuseSnapshot: true })));
  expect(JSON.stringify(source)).toBe(before);
});

it("starts with unfinished fields and confirms only a valid draft", () => {
  const draft = newMeal();
  expect(draft.name).toBe(""); expect(draft.symptomsAnswer).toBe("unanswered");
  expect(() => confirmedDraft(draft)).toThrow();
  const ingredient = upsertMealIngredient([], demoFoods[0], { kind: "measured", quantity: "150", unit: "g" }, "boiled");
  const input = confirmedDraft({ ...draft, name: "  Lunch  ", ingredients: ingredient, symptoms: ["bloating"] });
  expect(input).toMatchObject({ name: "Lunch", mealType: "other", notes: null, symptomsAnswer: "reported", symptoms: [{ symptomCode: "bloating" }], ingredients: [{ entryId: ingredient[0].id, sourceRecordId: demoFoods[0].sourceRecordId, origin: "manual_search" }], imageIds: [], analysisReviews: [] });
  expect(() => confirmedDraft({ ...draft, name: "Lunch", ingredients: ingredient, measuredAt: "2099-01-01T00:00:00Z" })).toThrow();
});
it("preserves the provider definition and multiplier when the total amount is overridden", () => {
  const food = demoFoods[0], definition = defaultDefinition(food)!;
  const portion = portionFromFields("200", "g", definition, "2")!;
  expect(portion).toEqual({ kind: "defined", definitionId: definition.id, quantity: "2", measuredOverride: { kind: "measured", quantity: "200", unit: "g" } });
  expect(portionGrams(portion, food)).toBe(200);
  expect(portionGrams(portionFromFields("2", "serving", definition)!, food)).toBe(300);
  for (const value of ["", "0", "-1", "Infinity", "1e4", "10abc", "10001"]) expect(portionFromFields(value, "g")).toBeNull();
  expect(portionFromFields("1", "serving")).toBeNull();
});
it("accepts volume-based foods without inventing a density or weight", () => {
  const food = { ...demoFoods[0], basisUnit: "ml" as const, densityGPerMl: null };
  const portion = portionFromFields("125,5", "ml")!;
  expect(portion).toEqual({ kind: "measured", quantity: "125.5", unit: "ml" });
  expect(portionGrams(portion, food)).toBeNull();
  expect(portionGrams(portion, { ...food, densityGPerMl: "1.1" })).toBeCloseTo(138.05);
});
it("preserves saved snapshot inputs on metadata-only edits, even without live food IDs", () => {
  const meal = createDemoMeals()[0];
  meal.ingredients[0].foodId = null; meal.ingredients[0].sourceRecordId = null;
  const draft = draftFromSavedMeal(meal);
  expect(mealChanges({ ...draft, notes: "Changed note" }).ingredients).toEqual(meal.ingredients.map(row => ({ entryId: row.entryId, reuseSnapshot: true })));
  expect(draft.ingredients[0].food).toBeUndefined();
  expect(() => confirmedDraft(draft)).toThrow("SOURCE_UNAVAILABLE");
});
it("retains entry identity while changing a portion and emits a new confirmed input", () => {
  const meal = createDemoMeals()[0], draft = draftFromSavedMeal(meal);
  const row = draft.ingredients[0];
  const ingredients = upsertMealIngredient(draft.ingredients, demoFoods[0], { kind: "measured", quantity: "175", unit: "g" }, "steamed", row.id);
  expect(ingredients[0]).toMatchObject({ id: row.id, grams: 175, method: "steamed" });
  expect(draft.ingredients[0].grams).toBe(150);
  expect(mealChanges({ ...draft, ingredients }).ingredients?.[0]).toMatchObject({ entryId: row.id, sourceRecordId: demoFoods[0].sourceRecordId, portion: { quantity: "175" } });
});
it("reuses a meal as a new occasion and cancels edits without mutating the saved record", () => {
  const meal = createDemoMeals()[0], initial = JSON.stringify(meal), session = loadMealSession();
  const edited = beginMealEditor(session, meal, "edit");
  expect(edited.draft.measuredAt).toBe(meal.loggedAt);
  edited.draft.name = "Unsaved";
  expect(cancelMealEditor(edited).draft).toBe(session.draft);
  const reused = beginMealEditor(session, meal, "reuse");
  expect(reused.draft.id).not.toBe(meal.id);
  expect(reused.draft.ingredients[0].id).not.toBe(meal.ingredients[0].entryId);
  expect(reused.draft).toMatchObject({ notes: "", symptoms: [], symptomsAnswer: "unanswered" });
  expect(JSON.stringify(meal)).toBe(initial);
});
it("reads nutrient values from the canonical summary without calculating substitutes", () => {
  const meal = createDemoMeals()[0], summary = meal.nutrition;
  expect(nutritionDisplay(summary).carbs).toBe(summary.macroSplit.items[0].grams);
  expect(nutritionDisplay(summary).calories).toBe(summary.energyDisplay.value);
  expect(nutritionDisplay().known).toBe(false);
  expect(nutritionDisplay().calories).toBeNull();
});
it("validates metadata without changing timestamps on a name edit", () => {
  const metadata = { name: "  Lunch  ", date: "05-11-2020", time: "12:30" };
  expect(mealMetadataPatch(metadata, "name")).toEqual({ name: "Lunch" });
  const now = new Date(2026, 6, 5, 15, 0);
  expect(validateMealTimestamp("31-02-2026", "99:99", now).errors).toEqual({ date: "invalidDate", time: "invalidTime" });
  expect(validateMealTimestamp("06-11-2099", "12:30", now).errors).toEqual({ date: "futureYear" });
  expect(validateMealTimestamp("2026-07-05", "12:30", now).errors).toEqual({ date: "dateFormat" });
  expect(validateMealTimestamp("06-07-2026", "12:30", now).errors).toEqual({ date: "futureMeasurement" });
  expect(validateMealTimestamp("05-07-2026", "15:01", now).errors).toEqual({ time: "futureMeasurement" });
});
it("accepts meals from the cutoff and only preserves older timestamps on existing meals", () => {
  const now = new Date("2028-02-29T12:00:00Z");
  const cutoff = "2023-02-28T00:00:00.000Z";
  const original = "2023-02-27T23:59:28.123Z";
  const allowed = getMeasurementDateTimeInputs(cutoff);
  const older = getMeasurementDateTimeInputs(original);
  expect(validateMealTimestamp(allowed.date, allowed.time, now).timestamp).toBe(cutoff);
  expect(validateMealTimestamp(older.date, older.time, now).errors).toEqual({ date: "oldMeasurement" });
  expect(validateMealTimestamp(older.date, older.time, now, original).timestamp).toBe(original);
});
it("retains accepted decimal text instead of rounding it through a binary number", () => {
  expect(portionFromFields("0001.12345678", "g")).toEqual({ kind: "measured", quantity: "1.12345678", unit: "g" });
  expect(portionFromFields("0.00000001", "g")).toEqual({ kind: "measured", quantity: "0.00000001", unit: "g" });
  expect(portionFromFields("1.123456789", "g")).toBeNull();
});
