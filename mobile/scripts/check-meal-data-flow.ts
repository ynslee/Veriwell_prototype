/** Exercise the real client against an isolated local Django/PostgreSQL test stack. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createAuthApi } from "../features/auth/api/authApi";
import { createMealBackend } from "../features/meals/services/mealService";
import type { CustomFoodInput, MealDraft } from "../features/meals/types";

const baseUrl = process.env.MEAL_API_TEST_URL;
if (baseUrl !== "http://127.0.0.1:18029") {
  throw new Error("Use the isolated test server at MEAL_API_TEST_URL=http://127.0.0.1:18029.");
}
const auth = createAuthApi({ baseUrl });
const email = `meal-${randomUUID()}@example.test`;
const password = "Synthetic-meal-flow-password-91!";
await auth.register({ email, password, displayName: "Synthetic meal integration" });
const tokens = await auth.signIn({ email, password });
const service = createMealBackend({ baseUrl, getAccessToken: async () => tokens.access });
const input: CustomFoodInput = {
  name: `Synthetic-${randomUUID()}`, basisUnit: "g", preparation: "raw", densityGPerMl: null,
  nutrients: [["CHOAVL", "30"], ["PROT", "20"], ["FAT", "10"], ["ENERC", "1000"]].map(([componentCode,valuePer100]) => ({ componentCode, valuePer100, status: "known", originalLabel: null, missingReason: null })),
  portions: [{ code: "PORTM", kind: "size", label: "Medium", quantity: "1", unit: "serving", grams: "180", millilitres: null, estimated: true }]
};
const food = await service.createCustomFood(input);
const found = await service.searchFoods({ q: input.name, sources: ["user-entered"] });
assert.equal(found.items[0].sourceRecordId, food.food.sourceRecordId);
const draft: MealDraft = {
  name: "Synthetic lunch", loggedAt: "2026-11-09T13:00:00+02:00", timezone: "Europe/Helsinki", mealType: "lunch",
  notes: null, symptomsAnswer: "reported", symptoms: [{ symptomCode: "bloating" }], imageIds: [], analysisReviews: [],
  ingredients: [{ entryId: randomUUID(), sourceRecordId: food.food.sourceRecordId,
    portion: { kind: "defined", definitionId: food.food.portions[0].id, quantity: "2",
      measuredOverride: { kind: "measured", quantity: "200", unit: "g" } },
    cookingMethod: "raw", cookingNote: null, origin: "custom", scannedGtin: null, suggestionId: null }]
};
const preview = await service.preview(draft);
assert.equal(preview.ingredients[0].portion.grams, "200");
assert.equal(preview.nutrition.macroSplit.percentageBasis, "weight");
assert.equal(preview.nutrition.macroSplit.items[0].percent, "50");
const key = randomUUID();
const saved = await service.save(draft, key);
assert.equal(saved.nutrition.macroSplit.denominatorGrams, "120");
assert.equal(saved.ingredients[0].portion.definitionSnapshot?.grams, "180");
assert.equal(saved.ingredients[0].source.providerSlug, "user-entered");
assert.equal(saved.nutrition.gi.value, null);
assert.equal((await service.save(draft, key)).id, saved.id);
assert.equal((await service.listMeals({ from: "2026-11-09T00:00:00Z", to: "2026-11-10T00:00:00Z" })).items[0].id, saved.id);
const newerFood = await service.updateCustomFood(food.id, { nutrients: input.nutrients.map(n => n.componentCode === "PROT" ? { ...n, valuePer100: "99" } : n) }, food.revision);
await service.deleteCustomFood(food.id, newerFood.revision);
assert.deepEqual((await service.getMeal(saved.id)).nutrition, saved.nutrition);
const edited = await service.updateMeal(saved.id, { notes: "Synthetic edit after source deletion" }, saved.revision);
assert.equal(edited.revision, 2);
assert.deepEqual(edited.nutrition.macroSplit, saved.nutrition.macroSplit);
assert.equal((await service.getRevision(saved.id, 1)).meal.notes, null);
assert.equal((await service.save(draft, key)).revision, 1);
await assert.rejects(service.updateMeal(saved.id, { notes: "Stale" }, 1), { status: 412 });
const prefs = await service.getDisplayPreferences();
assert.equal((await service.updateDisplayPreferences({ ...prefs, componentCodes: ["FAT", "ENERC"], energyUnit: "kJ" }, prefs.revision)).revision, 2);
const otherEmail = `meal-other-${randomUUID()}@example.test`;
await auth.register({ email: otherEmail, password, displayName: "Other synthetic account" });
const otherTokens = await auth.signIn({ email: otherEmail, password });
const other = createMealBackend({ baseUrl, getAccessToken: async () => otherTokens.access });
await assert.rejects(other.getMeal(saved.id), { status: 404 });
await service.deleteMeal(saved.id, edited.revision);
await assert.rejects(service.getMeal(saved.id), { status: 404 });
console.log("PASS: real client/auth/API/PostgreSQL flow, weight macros, editable defaults, immutable history, idempotency, revisions, preferences and ownership.");
