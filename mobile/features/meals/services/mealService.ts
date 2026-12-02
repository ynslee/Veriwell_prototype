import { createMealApi, type MealApi, type MealApiOptions } from "../api/mealApi";
import * as map from "./mealMapping";
import type { MealDataService } from "./mealService.types";
import { createMockMealService } from "./mockMealService";
import { appConfig } from "../../../constants/appConfig";

export type MealBackendOptions = MealApiOptions;
export function createMealService(api: MealApi): MealDataService {
  return {
    async listProviders(options) { return (await api.listProviders(options)).items; },
    async listNutrientComponents(options) { return (await api.listComponents(options)).items.map(map.component); },
    async searchFoods(query, options) { const p = await api.searchFoods(query, options); return { items: p.items.map(map.food), nextCursor: p.next_cursor, partial: p.partial, providerFailures: p.provider_failures.map(map.providerFailure) }; },
    async getFood(id, sourceId, options) { return map.food(await api.getFood(id, sourceId, options)); },
    async lookupBarcode(gtin, filters, options) { const p = await api.lookupBarcode(gtin, filters, options); return { gtin14: p.gtin14, candidates: p.candidates.map(map.food), partial: p.partial, providerFailures: p.provider_failures.map(map.providerFailure) }; },
    async listCustomFoods(page, options) { const p = await api.listCustomFoods(page, options); return { items: p.items.map(map.customFood), nextCursor: p.next_cursor }; },
    async createCustomFood(input, options) { return map.customFood(await api.createCustomFood(map.customWrite(input), options)); },
    async getCustomFood(id, options) { return map.customFood(await api.getCustomFood(id, options)); },
    async updateCustomFood(id, input, version, options) { return map.customFood(await api.updateCustomFood(id, map.customChanges(input), version, options)); },
    deleteCustomFood: api.deleteCustomFood,
    async preview(input, options) { const p = await api.preview(map.mealWrite(input), options); return { inputHash: p.input_hash, calculatedAt: p.calculated_at, ingredients: p.ingredients.map(map.ingredient), nutrition: map.nutrition(p.nutrition) }; },
    async save(input, key, options) { return map.meal(await api.save(map.mealWrite(input), key, options)); },
    async copyMeal(id, changes, revision, key, options) { return map.meal(await api.copyMeal(id, map.mealChanges(changes), revision, key, options)); },
    async listMeals(range, options) { const p = await api.listMeals(range, options); return { items: p.items.map(map.meal), nextCursor: p.next_cursor }; },
    async getMeal(id, options) { return map.meal(await api.getMeal(id, options)); },
    async updateMeal(id, changes, version, options) { return map.meal(await api.updateMeal(id, map.mealChanges(changes), version, options)); },
    deleteMeal: api.deleteMeal,
    async listRevisions(id, page, options) { const p = await api.listRevisions(id, page, options); return { items: p.items.map(map.revision), nextCursor: p.next_cursor }; },
    async getRevision(id, version, options) { return map.revision(await api.getRevision(id, version, options)); },
    async listSymptoms(includeRetired, options) { return (await api.listSymptoms(includeRetired, options)).items.map(r => ({ code: r.code, localizedLabels: r.localized_labels, vocabularyVersion: r.vocabulary_version, retiredAt: r.retired_at })); },
    async getDisplayPreferences(options) { return map.preferences(await api.getPreferences(options)); },
    async updateDisplayPreferences(input, version, options) { return map.preferences(await api.updatePreferences(map.preferenceWrite(input), version, options)); }
  };
}
export const createMealBackend = (options: MealBackendOptions): MealDataService => createMealService(createMealApi(options));

/** Mounted account scope: old in-flight work cannot refresh into another session. */
export function createMealBackendLease(options: MealBackendOptions) {
  let active = false;
  let generation = 0;
  const guarded = async (callback: () => Promise<string | null>) => {
    const started = generation;
    if (!active) return null;
    const token = await callback();
    return active && started === generation ? token : null;
  };
  return {
    service: createMealBackend({ ...options,
      getAccessToken: () => guarded(options.getAccessToken),
      refreshAccessToken: options.refreshAccessToken ? () => guarded(options.refreshAccessToken!) : undefined }),
    activate: () => { active = true; },
    deactivate: () => { active = false; generation++; }
  };
}

/** Mock selection happens before constructing an authenticated transport. */
export function createAppMealBackendLease(accountId: string, options?: MealBackendOptions) {
  if (appConfig.useMocks) return { service: createMockMealService(accountId), activate() {}, deactivate() {} };
  return options ? createMealBackendLease(options) : undefined;
}
