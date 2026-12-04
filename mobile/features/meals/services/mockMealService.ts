import { uuid } from "expo";
import { earliestLogDate } from "../../../utils/date";
import { mockComponents, mockFood, mockMealId, mockMealSymptoms } from "../../../fixtures/meals";
import { copyMock as copy, mockMealStore } from "../api/mockMeals";
import { mockIngredient, mockNutrition } from "../api/mockMealCalculations";
import { MealApiError } from "../api/mealApi";
import { CustomFoodWriteSchema, MealCreateSchema, MealPatchSchema, DisplayPreferencesWriteSchema } from "../schemas/mealApi";
import * as map from "./mealMapping";
import { foodPreparation } from "./foodPreparation";
import { foodNameMatchesExactly } from "./foodLanguage";
import type { MealDataService, PageRequest, RequestOptions } from "./mealService.types";
import type { CustomFoodInput, IngredientInput, IngredientSnapshot, Meal, MealDraft, MealRevision } from "../types";

/** Same domain contract as createMealService. All records are account-scoped and session-only. */
export function createMockMealService(accountId: string): MealDataService {
  const store = () => mockMealStore(accountId);
  const symptoms = () => [...mockMealSymptoms, ...store().customSymptoms];
  const fail = (status: number, code: string): never => { throw new MealApiError("http", code, status, code); };
  const check = (options?: RequestOptions) => { if (options?.signal?.aborted) throw new Error("ABORTED"); };
  function page<T>(rows: T[], options: PageRequest = {}) {
    const offset = options.cursor ? Number(options.cursor) : 0;
    const limit = options.limit ?? 20;
    if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 100) fail(422, "INVALID_PAGE");
    return copy({ items: rows.slice(offset, offset + limit), nextCursor: offset + limit < rows.length ? String(offset + limit) : null });
  }
  function meal(id: string) { return store().meals.find(row => row.id === id && row.deletedAt === null) ?? fail(404, "NOT_FOUND"); }
  function version(actual: number, expected: number) { if (actual !== expected) fail(412, "REVISION_CONFLICT"); }
  function ingredients(input: MealDraft["ingredients"] | (IngredientInput | { entryId: string; reuseSnapshot: true })[], previous?: Meal): IngredientSnapshot[] {
    if (new Set(input.map(row => row.entryId)).size !== input.length) fail(422, "DUPLICATE_ENTRY");
    return input.map(entry => {
      if ("reuseSnapshot" in entry) {
        const original = previous?.ingredients.find(row => row.entryId === entry.entryId) ?? fail(422, "INVALID_SNAPSHOT_REUSE");
        return { ...copy(original), id: uuid.v4(), nutrients: original.nutrients.map(row => ({ ...copy(row), id: uuid.v4() })) };
      }
      const food = store().foods.find(row => row.sourceRecordId === entry.sourceRecordId && row.deletedAt === null) ?? fail(404, "SOURCE_UNAVAILABLE");
      if (entry.origin === "llm_suggestion" || entry.suggestionId) fail(422, "FEATURE_DEFERRED");
      if ((entry.origin === "custom") !== (food.source.providerSlug === "user-entered")) fail(422, "INVALID_ORIGIN");
      if (entry.origin === "barcode" ? !entry.scannedGtin || !food.gtin14s.includes(entry.scannedGtin) : entry.scannedGtin !== null) fail(422, "INVALID_BARCODE");
      return copy(mockIngredient(entry, food));
    });
  }
  function observations(input: MealDraft["symptoms"], previous?: Meal) {
    return input.map(row => {
      const historical = previous?.symptoms.find(item => item.symptomCode === row.symptomCode);
      const symptom = symptoms().find(item => item.code === row.symptomCode);
      if (!symptom && !historical) fail(422, "UNKNOWN_SYMPTOM");
      return historical ?? { symptomCode: row.symptomCode, labelSnapshot: symptom!.localizedLabels, vocabularyVersion: symptom!.vocabularyVersion };
    });
  }
  function semantics(input: Pick<MealDraft, "symptoms" | "symptomsAnswer" | "imageIds"> & { analysisReviews?: MealDraft["analysisReviews"] }) {
    if ((input.symptomsAnswer === "reported") !== !!input.symptoms.length || new Set(input.symptoms.map(row => row.symptomCode)).size !== input.symptoms.length) fail(422, "INVALID_SYMPTOMS");
    if (input.imageIds.length || input.analysisReviews?.length) fail(422, "FEATURE_DEFERRED");
  }
  function record(value: Meal, action: MealRevision["action"]) {
    const history = store().revisions.get(value.id) ?? [];
    history.push({ meal: copy(value), action, actorId: accountId, savedAt: value.updatedAt, changeReason: null, changedPaths: [] });
    store().revisions.set(value.id, history);
    store().meals = [value, ...store().meals.filter(row => row.id !== value.id)];
  }
  function custom(id: string) { return store().customFoods.find(row => row.id === id && row.deletedAt === null) ?? fail(404, "NOT_FOUND"); }
  function customValue(input: CustomFoodInput, original?: ReturnType<typeof custom>) {
    CustomFoodWriteSchema.parse(map.customWrite(input));
    const index = store().sequence++;
    const food = mockFood(index, input.name, null, [null, null, null, null], "other", true);
    if (original) food.id = original.id;
    food.sourceRecordId = mockMealId(index + 10000);
    food.source.providerFoodId = food.id;
    food.source.datasetVersion = String((original?.revision ?? 0) + 1);
    food.basisUnit = input.basisUnit; food.densityGPerMl = input.densityGPerMl; food.preparation = input.preparation;
    food.nutrients = input.nutrients.map(row => {
      const component = mockComponents.find(item => item.code === row.componentCode) ?? fail(422, "UNKNOWN_COMPONENT");
      return { component, valuePer100: row.valuePer100, status: row.status, missingReason: row.missingReason, sourceMetadata: { trace: food.source, originalValue: row.valuePer100, originalUnit: component.unit, originalPath: `/nutrients/${component.code}`, originalBasisQuantity: "100", originalBasisUnit: input.basisUnit, derivation: { mock: true } } };
    });
    food.portions = input.portions.map(row => ({ ...row, id: uuid.v4(), provenance: { kind: "user", reference: "mock-user", version: "1", retrievedAt: null, estimated: row.estimated, densityGPerMl: input.densityGPerMl, densitySource: input.densityGPerMl === null ? null : "user" } }));
    food.completeness.knownComponentCodes = food.nutrients.filter(row => row.valuePer100 !== null).map(row => row.component.code);
    food.completeness.missingComponentCodes = mockComponents.filter(component => !food.nutrients.some(row => row.component.code === component.code && row.valuePer100 !== null)).map(row => row.code);
    food.completeness.estimatedComponentCodes = food.nutrients.filter(row => row.status === "estimated").map(row => row.component.code);
    const now = new Date().toISOString();
    const value = { id: food.id, revision: (original?.revision ?? 0) + 1, food, createdAt: original?.createdAt ?? now, updatedAt: now, deletedAt: null };
    store().foods.push(food); store().customFoods = [value, ...store().customFoods.filter(row => row.id !== value.id)];
    return copy(value);
  }
  return {
    async listProviders(options) { check(options); return [{ slug: "mock-foods", name: "Illustrative foods", capabilities: { search: true, detail: true, barcode: false, bulk: false }, enabled: true }, { slug: "user-entered", name: "My foods", capabilities: { search: true, detail: true, barcode: false, bulk: false }, enabled: true }]; },
    async listNutrientComponents(options) { check(options); return copy(mockComponents); },
    async searchFoods(filters, options) {
      check(options);
      const term = filters.q.trim().toLowerCase();
      const activeSources = new Set(store().foods.filter(row => row.deletedAt === null).map(row => row.id));
      const latest = new Map(store().foods.filter(row => activeSources.has(row.id) && row.deletedAt === null).map(row => [row.id, row]));
      const rows = [...latest.values()].filter(row => [row.name, ...Object.values(row.localizedNames)].some(name => name.toLowerCase().includes(term)) && (!filters.sources?.length || filters.sources.includes(row.source.providerSlug)) && (!filters.preparation || foodPreparation(row) === filters.preparation));
      // Match the live API ordering so exact results reach the first page.
      rows.sort((a, b) => Number(foodNameMatchesExactly(b, term)) - Number(foodNameMatchesExactly(a, term)));
      return { ...page(rows, filters), partial: false, providerFailures: [] };
    },
    async getFood(id, sourceId, options) { check(options); return copy(store().foods.find(row => row.id === id && (!sourceId || row.sourceRecordId === sourceId) && row.deletedAt === null) ?? fail(404, "NOT_FOUND")); },
    async lookupBarcode(gtin, _filters, options) { check(options); return { gtin14: gtin, candidates: [], partial: false, providerFailures: [] }; },
    async listCustomFoods(filters, options) { check(options); return page(store().customFoods.filter(row => row.deletedAt === null), filters); },
    async createCustomFood(input, options) { check(options); return customValue(input); },
    async getCustomFood(id, options) { check(options); return copy(custom(id)); },
    async updateCustomFood(id, input, revision, options) {
      check(options); const old = custom(id); version(old.revision, revision);
      const full: CustomFoodInput = { name: old.food.name, basisUnit: old.food.basisUnit, nutrients: old.food.nutrients.map(row => ({ componentCode: row.component.code, valuePer100: row.valuePer100, status: row.status, originalLabel: null, missingReason: row.missingReason })), portions: old.food.portions, densityGPerMl: old.food.densityGPerMl, preparation: old.food.preparation, ...input };
      return customValue(full, old);
    },
    async deleteCustomFood(id, revision, options) { check(options); const old = custom(id); version(old.revision, revision); old.deletedAt = new Date().toISOString(); for (const food of store().foods.filter(row => row.id === id)) food.deletedAt = old.deletedAt; },
    async preview(input, options) {
      check(options); MealCreateSchema.parse(map.mealWrite(input));
      semantics(input);
      const rows = ingredients(input.ingredients);
      return { inputHash: "0".repeat(64), calculatedAt: new Date().toISOString(), ingredients: copy(rows), nutrition: mockNutrition(rows, store().preferences.energyUnit) };
    },
    async save(input, key, options) {
      check(options); MealCreateSchema.parse(map.mealWrite(input));
      semantics(input);
      if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) fail(422, "INVALID_IDEMPOTENCY_KEY");
      const payload = JSON.stringify(input), saved = store().saves.get(key);
      if (saved) {
        if (saved.payload !== payload) fail(409, "IDEMPOTENCY_PAYLOAD_MISMATCH");
        meal(saved.meal.id); return copy(saved.meal);
      }
      if (new Date(input.loggedAt) < earliestLogDate()) fail(422, "VALIDATION_ERROR");
      const rows = ingredients(input.ingredients), now = new Date().toISOString();
      const value: Meal = { ...copy(input), loggedAt: new Date(input.loggedAt).toISOString(), id: uuid.v4(), revision: 1, symptoms: observations(input.symptoms), ingredients: rows, analysisNameReviews: [], suggestionReviews: [], nutrition: mockNutrition(rows, store().preferences.energyUnit), createdAt: now, updatedAt: now, deletedAt: null };
      record(value, "created"); store().saves.set(key, { payload, meal: copy(value) }); return copy(value);
    },
    async copyMeal(id, changes, revision, key, options) {
      check(options); MealPatchSchema.parse(map.mealChanges(changes));
      if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) fail(422, "INVALID_IDEMPOTENCY_KEY");
      const payload = JSON.stringify({ id, revision, changes }), cacheKey = `copy:${id}:${key}`;
      const saved = store().saves.get(cacheKey);
      if (saved) {
        if (saved.payload !== payload) fail(409, "IDEMPOTENCY_PAYLOAD_MISMATCH");
        meal(saved.meal.id); return copy(saved.meal);
      }
      const old = meal(id); version(old.revision, revision);
      if (changes.analysisReviews?.length) fail(422, "FEATURE_DEFERRED");
      const requested = changes.ingredients ?? old.ingredients.map(row => ({ entryId: row.entryId, reuseSnapshot: true as const }));
      const rows = ingredients(requested, old);
      const nutrition = rows.length === old.ingredients.length && requested.every(row => "reuseSnapshot" in row)
        ? copy(old.nutrition) : mockNutrition(rows, store().preferences.energyUnit);
      const ids = new Map(rows.map(row => [row.entryId, uuid.v4()]));
      for (const row of rows) row.entryId = ids.get(row.entryId)!;
      for (const total of nutrition.nutrients) total.missingEntryIds = total.missingEntryIds.map(value => ids.get(value)!);
      if (nutrition.gi.status === "unavailable") nutrition.gi.missingEntryIds = nutrition.gi.missingEntryIds.map(value => ids.get(value)!);
      else nutrition.gi.evidenceEntryIds = nutrition.gi.evidenceEntryIds.map(value => ids.get(value)!);
      nutrition.derivation.inputSnapshotIds = rows.flatMap(row => row.nutrients.map(value => value.id));
      const imageIds = changes.imageIds ?? old.imageIds;
      const images = new Map(imageIds.map(value => [value, old.imageIds.includes(value) ? uuid.v4() : value]));
      const now = new Date().toISOString();
      const { ingredients: _ingredients, symptoms: _symptoms, changeReason: _reason, analysisReviews: _reviews, ...metadata } = changes;
      const value: Meal = { ...copy(old), ...metadata, id: uuid.v4(), revision: 1,
        loggedAt: new Date(changes.loggedAt ?? now).toISOString(), ingredients: rows, nutrition,
        symptoms: changes.symptoms ? observations(changes.symptoms, old) : copy(old.symptoms),
        imageIds: imageIds.map(value => images.get(value)!),
        imageAnalysisResults: old.imageAnalysisResults?.map(result => ({ ...copy(result), id: uuid.v4(), imageId: result.imageId ? images.get(result.imageId) ?? null : null, status: result.imageId && images.has(result.imageId) ? result.status : "outdated", copiedFromId: result.id, createdAt: now })),
        createdAt: now, updatedAt: now, deletedAt: null };
      if ((value.symptomsAnswer === "reported") !== !!value.symptoms.length) fail(422, "INVALID_SYMPTOMS");
      record(value, "created"); store().saves.set(cacheKey, { payload, meal: copy(value) }); return copy(value);
    },
    async listMeals(range = {}, options) { check(options); return page(store().meals.filter(row => row.deletedAt === null && (!range.from || Date.parse(row.loggedAt) >= Date.parse(range.from)) && (!range.to || Date.parse(row.loggedAt) < Date.parse(range.to))).sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt) || b.id.localeCompare(a.id)), range); },
    async getMeal(id, options) { check(options); return copy(meal(id)); },
    async updateMeal(id, changes, revision, options) {
      check(options); MealPatchSchema.parse(map.mealChanges(changes)); const old = meal(id); version(old.revision, revision);
      if (changes.loggedAt && Date.parse(changes.loggedAt) !== Date.parse(old.loggedAt) && new Date(changes.loggedAt) < earliestLogDate()) {
        fail(422, "VALIDATION_ERROR");
      }
      semantics({ ...old, ...changes });
      const requested = changes.ingredients ?? old.ingredients.map(row => ({ entryId: row.entryId, reuseSnapshot: true as const }));
      const rows = ingredients(requested, old);
      const allReused = rows.length === old.ingredients.length && requested.every(row => "reuseSnapshot" in row);
      const nutrition = allReused ? { ...copy(old.nutrition), derivation: { ...copy(old.nutrition.derivation), inputSnapshotIds: rows.map(row => row.id) } } : mockNutrition(rows, store().preferences.energyUnit);
      const { ingredients: _ingredients, symptoms: _symptoms, changeReason: _reason, analysisReviews: _reviews, ...metadata } = changes;
      const value: Meal = { ...copy(old), ...metadata, loggedAt: new Date(changes.loggedAt ?? old.loggedAt).toISOString(), ingredients: rows, symptoms: changes.symptoms ? observations(changes.symptoms, old) : copy(old.symptoms), revision: old.revision + 1, updatedAt: new Date().toISOString(), nutrition };
      value.imageAnalysisResults = value.imageAnalysisResults?.map(result => ({ ...result, status: result.imageId && value.imageIds.includes(result.imageId) ? result.status : "outdated" }));
      record(value, "edited"); return copy(value);
    },
    async deleteMeal(id, revision, options) { check(options); const old = meal(id); version(old.revision, revision); record({ ...copy(old), deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), revision: old.revision + 1 }, "deleted"); },
    async listRevisions(id, filters, options) { check(options); meal(id); return page([...(store().revisions.get(id) ?? [])].reverse(), filters); },
    async getRevision(id, revision, options) { check(options); meal(id); return copy(store().revisions.get(id)?.find(row => row.meal.revision === revision) ?? fail(404, "NOT_FOUND")); },
    async listSymptoms(includeRetired, options) {
      check(options);
      return copy(symptoms().filter(symptom => includeRetired || symptom.retiredAt === null));
    },
    async createSymptom(rawName, options) {
      check(options);
      const name = rawName.normalize("NFKC").trim().replace(/\s+/g, " ");
      if (!name || name.length > 80 || /\p{Cc}/u.test(name)) fail(422, "VALIDATION_ERROR");
      const custom = store().customSymptoms;
      const previous = custom.find(symptom => symptom.localizedLabels.en.toLowerCase() === name.toLowerCase());
      if (previous) return copy(previous);
      const symptom = { code: `custom-${uuid.v4()}`, localizedLabels: { en: name }, vocabularyVersion: "user-1", retiredAt: null };
      custom.push(symptom);
      return copy(symptom);
    },
    async getDisplayPreferences(options) { check(options); return copy(store().preferences); },
    async updateDisplayPreferences(input, revision, options) { check(options); DisplayPreferencesWriteSchema.parse(map.preferenceWrite(input)); version(store().preferences.revision, revision); store().preferences = { ...copy(input), revision: revision + 1, updatedAt: new Date().toISOString() }; return copy(store().preferences); }
  };
}
