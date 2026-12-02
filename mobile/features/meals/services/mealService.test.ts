import { createMealApi } from "../api/mealApi";
import { createMealService, createMealBackendLease } from "./mealService";
import * as mapping from "./mealMapping";
import { wireDraft, wireFood, wireMeal, ids } from "../__fixtures__/wire";

it("preserves opaque metadata keys, decimal strings and unavailable states", () => {
  const food = mapping.food(wireFood);
  expect(food.localizedNames.fi_FI).toBe("Preserve dictionary keys");
  expect(food.nutrients[0].sourceMetadata.derivation.provider_field).toBe("Preserve source metadata keys");
  const meal = mapping.meal(wireMeal);
  expect(meal.nutrition.macroSplit.percentageBasis).toBe("weight");
  expect(meal.nutrition.macroSplit.denominatorGrams).toBe("60");
  expect(meal.nutrition.gi.value).toBeNull();
});

it("maps stored current/outdated results and preserves opaque analyzer payload keys", async () => {
  const current = { id: ids.entry, image_id: ids.food, image_sha256: "a".repeat(64), backend: "qa-fixture", payload: { provider_field: { food_name: "Rice", score: "0.987654321" } }, status: "current" as const, copied_from_id: ids.source, created_at: wireMeal.created_at };
  const outdated = { ...current, id: ids.source, image_id: null, status: "outdated" as const, copied_from_id: null };
  const response = { ...wireMeal, image_ids: [ids.food], image_analysis_results: [current, outdated] };
  const fetchImpl = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>().mockResolvedValue({ ok: true, status: 201, json: async () => response } as Response);
  const service = createMealService(createMealApi({ baseUrl: "https://api.veriwell.test", getAccessToken: async () => "token", fetchImpl }));
  const changes = { imageIds: [ids.food], ingredients: [{ entryId: ids.entry, reuseSnapshot: true as const }] };
  const before = JSON.stringify(changes);
  const meal = await service.copyMeal(ids.meal, changes, 2, "copy-key");
  expect(meal.imageAnalysisResults).toEqual([
    { id: current.id, imageId: ids.food, imageSha256: current.image_sha256, backend: current.backend, payload: current.payload, status: "current", copiedFromId: ids.source, createdAt: current.created_at },
    { id: outdated.id, imageId: null, imageSha256: current.image_sha256, backend: current.backend, payload: current.payload, status: "outdated", copiedFromId: null, createdAt: current.created_at },
  ]);
  expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body))).toEqual({ image_ids: [ids.food], ingredients: [{ entry_id: ids.entry, reuse_snapshot: true }] });
  expect(JSON.stringify(changes)).toBe(before);
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});

it("keeps the selected default and explicit total override separate", () => {
  const wire = { kind: "defined" as const, definition_id: ids.definition, quantity: "2", measured_override: { kind: "measured" as const, quantity: "200", unit: "g" as const } };
  expect(mapping.portionWrite(mapping.portionInput(wire))).toEqual(wire);
});

it("retains snapshot reuse and null clears without adding omitted fields", () => {
  expect(mapping.mealChanges({ notes: null, ingredients: [{ entryId: ids.entry, reuseSnapshot: true }] })).toEqual({ notes: null, ingredients: [{ entry_id: ids.entry, reuse_snapshot: true }] });
  expect(mapping.customChanges({ densityGPerMl: null })).toEqual({ density_g_per_ml: null });
});

it("integrates transport, validation and domain mapping without mutating the draft", async () => {
  const fetchImpl = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>().mockResolvedValue({ ok: true, status: 201, json: async () => wireMeal } as Response);
  const service = createMealService(createMealApi({ baseUrl: "https://api.veriwell.test", getAccessToken: async () => "token", fetchImpl }));
  const draft = { name: wireDraft.name, loggedAt: wireDraft.logged_at, timezone: wireDraft.timezone,
    mealType: wireDraft.meal_type, notes: null, symptomsAnswer: "unanswered" as const, symptoms: [],
    ingredients: [{ entryId: ids.entry, sourceRecordId: ids.source, portion: { kind: "measured" as const, quantity: "100", unit: "g" as const }, cookingMethod: "raw" as const, cookingNote: null, origin: "custom" as const, scannedGtin: null, suggestionId: null }], imageIds: [], analysisReviews: [] };
  const original = JSON.parse(JSON.stringify(draft));
  const meal = await service.save(draft,"retained-save-key");
  expect(meal.id).toBe(ids.meal);
  expect(meal.ingredients[0].source.providerFoodId).toBe(ids.food);
  expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body))).toEqual(wireDraft);
  expect(draft).toEqual(original);
});

it("rejects credentials that finish resolving after the account lease is closed", async () => {
  let finish!: (value: string) => void;
  const getAccessToken = () => new Promise<string>(resolve => { finish = resolve; });
  const fetchImpl = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();
  const lease = createMealBackendLease({ baseUrl: "https://api.veriwell.test", getAccessToken, fetchImpl });
  lease.activate();
  const request = lease.service.listMeals();
  lease.deactivate();
  finish("token-from-later-session");
  await expect(request).rejects.toMatchObject({ kind: "authentication" });
  expect(fetchImpl).not.toHaveBeenCalled();
});

it("does not release an earlier activation's credentials after the lease is reactivated", async () => {
  let finish!: (value: string) => void;
  const fetchImpl = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();
  const lease = createMealBackendLease({ baseUrl: "https://api.veriwell.test", getAccessToken: () => new Promise(resolve => { finish = resolve; }), fetchImpl });
  lease.activate(); const request = lease.service.listMeals(); lease.deactivate(); lease.activate(); finish("old-activation-token");
  await expect(request).rejects.toMatchObject({ kind: "authentication" }); expect(fetchImpl).not.toHaveBeenCalled(); lease.deactivate();
});
