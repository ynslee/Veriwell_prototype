import { demoDraft, demoFoods } from "../../../fixtures/meals";
import { resetMockMeals } from "../api/mockMeals";
import { createMockMealService } from "./mockMealService";
import type { CustomFoodInput } from "../types";

const customInput: CustomFoodInput = { name: "My soup", basisUnit: "g", nutrients: ["CHOAVL", "PROT", "FAT", "ENERC"].map(componentCode => ({ componentCode, valuePer100: null, status: "missing", originalLabel: null, missingReason: "not_provided" })), portions: [], densityGPerMl: null, preparation: null };
beforeEach(() => resetMockMeals());
it("uses canonical food records, paginates search and keeps returned values detached", async () => {
  const service = createMockMealService("alice");
  const page = await service.searchFoods({ q: "rice", limit: 1 });
  expect(page.items[0].sourceRecordId).toBeTruthy(); expect(page.items[0].nutrients[0].valuePer100).toBe("23"); expect(page.nextCursor).toBeTruthy();
  const second = await service.searchFoods({ q: "rice", limit: 1, cursor: page.nextCursor! }); expect(second.items[0].id).not.toBe(page.items[0].id);
  page.items[0].name = "Mutated caller copy"; expect((await service.getFood(demoFoods[0].id)).name).toBe("Brown rice, cooked");
});
it("previews without writing, resolves provider defaults and preserves a final override", async () => {
  const service = createMockMealService("alice"), input = demoDraft(), food = demoFoods[0];
  input.ingredients[0].portion = { kind: "defined", definitionId: food.portions[0].id, quantity: "2", measuredOverride: { kind: "measured", quantity: "200", unit: "g" } };
  const preview = await service.preview(input);
  expect(preview.ingredients[0].portion).toMatchObject({ grams: "200", definitionSnapshot: { grams: "150" }, input: { quantity: "2", measuredOverride: { quantity: "200" } } });
  expect(preview.nutrition.nutrients.find(row => row.component.code === "CHOAVL")?.value).toBe("46");
  expect(preview.nutrition.macroSplit.percentageBasis).toBe("weight"); expect(preview.nutrition.gi.status).toBe("unavailable");
  expect((await service.listMeals()).items).toHaveLength(2);
});
it("replays the original save, rejects key mismatch, and enforces revisions", async () => {
  const service = createMockMealService("alice"), input = demoDraft();
  const meal = await service.save(input, "retry-key");
  expect(await service.save(input, "retry-key")).toEqual(meal);
  await expect(service.save({ ...input, name: "Different" }, "retry-key")).rejects.toMatchObject({ status: 409 });
  const edited = await service.updateMeal(meal.id, { notes: "New note" }, meal.revision); expect(edited.revision).toBe(2);
  expect(await service.save(input, "retry-key")).toEqual(meal);
  await expect(service.updateMeal(meal.id, { notes: "Stale" }, meal.revision)).rejects.toMatchObject({ status: 412 });
  expect((await service.getRevision(meal.id, 1)).meal.notes).toBeNull();
});
it("keeps saved snapshots readable after deleting a private source and supports explicit reuse", async () => {
  const service = createMockMealService("alice"), custom = await service.createCustomFood(customInput), input = demoDraft();
  input.ingredients[0] = { ...input.ingredients[0], sourceRecordId: custom.food.sourceRecordId, origin: "custom" };
  const meal = await service.save(input, "custom-key"); await service.deleteCustomFood(custom.id, custom.revision);
  await expect(service.getFood(custom.food.id, custom.food.sourceRecordId)).rejects.toMatchObject({ status: 404 });
  expect((await service.getMeal(meal.id)).ingredients).toEqual(meal.ingredients);
  const edited = await service.updateMeal(meal.id, { notes: "Still frozen", ingredients: [{ entryId: meal.ingredients[0].entryId, reuseSnapshot: true }] }, meal.revision);
  expect(edited.ingredients[0].nutrients.map(({ id: _id, ...value }) => value)).toEqual(meal.ingredients[0].nutrients.map(({ id: _id, ...value }) => value));
  expect(edited.ingredients[0].id).not.toBe(meal.ingredients[0].id);
  expect(edited.nutrition.macroSplit.items.every(row => row.grams === null)).toBe(true);
});
it("isolates private foods, meals, preferences and idempotency by account", async () => {
  const alice = createMockMealService("alice"), bob = createMockMealService("bob"), input = demoDraft();
  const custom = await alice.createCustomFood(customInput), meal = await alice.save(input, "same-key");
  await expect(bob.getFood(custom.food.id)).rejects.toMatchObject({ status: 404 }); await expect(bob.getMeal(meal.id)).rejects.toMatchObject({ status: 404 });
  const other = await bob.save(input, "same-key"); expect(other.id).not.toBe(meal.id);
  const preferences = await alice.getDisplayPreferences(); await alice.updateDisplayPreferences({ ...preferences, componentCodes: ["ENERC"], energyUnit: "kJ" }, preferences.revision);
  expect((await bob.getDisplayPreferences()).energyUnit).toBe("kcal");
  await alice.deleteMeal(meal.id, meal.revision); await expect(alice.getMeal(meal.id)).rejects.toMatchObject({ status: 404 }); expect((await bob.getMeal(other.id)).id).toBe(other.id);
});
it("rejects unsupported provenance and inconsistent symptom answers rather than masking live errors", async () => {
  const service = createMockMealService("alice"), input = demoDraft();
  await expect(service.save({ ...input, symptomsAnswer: "reported" }, "invalid-symptoms")).rejects.toThrow();
  await expect(service.preview({ ...input, ingredients: [{ ...input.ingredients[0], origin: "custom" }] })).rejects.toMatchObject({ status: 422 });
  await expect(service.save(input, "")).rejects.toMatchObject({ status: 422 });
});
it("does not rewrite saved nutrition after a preference change and a metadata-only edit", async () => {
  const service = createMockMealService("alice"), meal = await service.save(demoDraft(), "frozen-energy");
  const preferences = await service.getDisplayPreferences(); await service.updateDisplayPreferences({ ...preferences, energyUnit: "kJ" }, preferences.revision);
  const edited = await service.updateMeal(meal.id, { notes: "Metadata only" }, meal.revision);
  expect(edited.nutrition.energyDisplay).toEqual(meal.nutrition.energyDisplay);
  expect(edited.nutrition.macroSplit).toEqual(meal.nutrition.macroSplit);
  expect((await service.preview(demoDraft())).nutrition.energyDisplay.unit).toBe("kJ");
});
