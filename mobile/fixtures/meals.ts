import type { CookingMethod, Food, Meal, MealDraft, NutrientComponent, SourceTrace, Symptom } from "../features/meals/types";
import { mockIngredient, mockNutrition } from "../features/meals/api/mockMealCalculations";

/** Synthetic, contract-shaped fixtures. Never seeded as real nutrition records. */
export const mockMealId = (index: number) => `10000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
export const mockComponents: NutrientComponent[] = ["CHOAVL", "PROT", "FAT", "ENERC"].map(code => ({ code, name: code, definition: "Illustrative demo component", tagSystem: "mock", tag: code, unit: code === "ENERC" ? "kJ" : "g", dictionaryVersion: "mock-1" }));
const timestamp = "2026-11-01T00:00:00Z";
export function mockFood(index: number, name: string, serving: number | null, values: (number | null)[], preparation: CookingMethod, custom = false): Food {
  const source: SourceTrace = { providerSlug: custom ? "user-entered" : "mock-foods", providerFoodId: mockMealId(index), datasetKey: "mock", dataType: custom ? "custom" : "fixture", datasetVersion: "1", retrievedAt: timestamp, licenceId: "mock-only", licenceUrl: "urn:veriwell:mock", attributionText: "Illustrative demo data", licenceTermsSha256: "0".repeat(64), mappingVersion: "mock-1", rawPayloadSha256: "0".repeat(64), componentCatalogueSha256: null };
  return { id: mockMealId(index), sourceRecordId: mockMealId(index + 100), name, localizedNames: {}, source, basisQuantity: "100", basisUnit: "g",
    nutrients: mockComponents.map((component, i) => ({ component, valuePer100: values[i] == null ? null : String(values[i]), status: values[i] == null ? "missing" : "estimated", missingReason: values[i] == null ? "not_provided" : null,
      sourceMetadata: { trace: source, originalValue: values[i] == null ? null : String(values[i]), originalUnit: component.unit, originalPath: `/nutrients/${component.code}`, originalBasisQuantity: "100", originalBasisUnit: "g", derivation: { mock: true } } })),
    portions: serving === null ? [] : [{ id: mockMealId(index + 200), code: "serving", kind: "serving", label: "Serving", quantity: "1", unit: "serving", grams: String(serving), millilitres: null, estimated: true, provenance: { kind: "provider", reference: "mock-fixture", version: "1", retrievedAt: timestamp, estimated: true, densityGPerMl: null, densitySource: null } }],
    gtin14s: [], packageSize: null, densityGPerMl: null, preparation, qualityFlags: ["illustrative_mock_data"], completeness: { requiredComponentCodes: mockComponents.map(row => row.code), policyVersion: "mock-1", knownComponentCodes: mockComponents.filter((_, i) => values[i] != null).map(row => row.code), missingComponentCodes: mockComponents.filter((_, i) => values[i] == null).map(row => row.code), estimatedComponentCodes: mockComponents.filter((_, i) => values[i] != null).map(row => row.code) }, deletedAt: null };
}
export const demoFoods: Food[] = [
  mockFood(1, "Brown rice, cooked", 150, [23, 2.7, 0.9, 464], "boiled"),
  mockFood(2, "White rice, cooked", 150, [28, 2.7, 0.3, 525], "boiled"),
  mockFood(3, "Basmati rice, cooked", 150, [25, 3, 0.5, 487], "boiled"),
  mockFood(4, "Chicken breast", 100, [0, 31, 3.6, 654], "grilled"),
  mockFood(5, "Avocado", 50, [8.5, 2, 14.7, 730], "raw"),
  mockFood(6, "Broccoli", 80, [7, 2.4, 0.4, 172], "steamed"),
  mockFood(7, "Brown rice, raw", 50, [71.35, 7.94, 2.92, 1515.17], "raw")
].map((food, index) => ({ ...food,
  portions: index === 0 ? [...food.portions,
    { ...food.portions[0], id: mockMealId(11001), code: "small", kind: "size" as const, label: "Small", grams: "100" },
    { ...food.portions[0], id: mockMealId(11002), code: "large", kind: "size" as const, label: "Large", grams: "250" }
  ] : food.portions,
  localizedNames: {
  en: food.name,
  fi: ["Täysjyväriisi, keitetty", "Valkoinen riisi, keitetty", "Basmatiriisi, keitetty", "Broilerin rintafilee", "Avokado", "Parsakaali", "Täysjyväriisi, raaka"][index],
  sv: ["Fullkornsris, kokt", "Vitt ris, kokt", "Basmatiris, kokt", "Kycklingbröst", "Avokado", "Broccoli", "Fullkornsris, rå"][index]
} }));
export const manualFoodExamples = demoFoods.slice(0, 3);
export const mockMealSymptoms: Symptom[] = ["bloating", "fatigue", "brain_fog", "heartburn", "nausea", "headache", "energy_boost", "stomach_cramp", "skin_flush", "joint_pain", "good_mood", "sluggish"].map(code => ({ code, localizedLabels: { en: code.split("_").map(word => word[0].toUpperCase() + word.slice(1)).join(" ") }, vocabularyVersion: "mock-1", retiredAt: null }));
export function createDemoMeals(now = new Date()): Meal[] {
  return [
    { name: "Rice & chicken bowl", indexes: [0, 3, 4], grams: [150, 100, 50], mealType: "lunch" as const, notes: "Example lunch with grilled chicken, brown rice and fresh avocado.", symptom: "good_mood" },
    { name: "Chicken, basmati rice and broccoli", indexes: [2, 3, 5], grams: [150, 120, 80], mealType: "dinner" as const, notes: "Example dinner with steamed broccoli and grilled chicken.", symptom: null }
  ].map((example, index) => {
    const loggedAt = new Date(now.getTime() - (index + 1) * 60 * 60 * 1000).toISOString();
    const ingredients = example.indexes.map((foodIndex, i) => mockIngredient({ entryId: mockMealId(400 + index * 10 + i), sourceRecordId: demoFoods[foodIndex].sourceRecordId, portion: { kind: "measured", quantity: String(example.grams[i]), unit: "g" }, cookingMethod: demoFoods[foodIndex].preparation as CookingMethod, cookingNote: null, origin: "manual_search", scannedGtin: null, suggestionId: null }, demoFoods[foodIndex]));
    return { id: mockMealId(300 + index), revision: 1, name: example.name, loggedAt, timezone: "Europe/Helsinki", mealType: example.mealType, notes: example.notes, symptomsAnswer: example.symptom ? "reported" : "unanswered", symptoms: example.symptom ? [{ symptomCode: example.symptom, labelSnapshot: mockMealSymptoms.find(row => row.code === example.symptom)!.localizedLabels, vocabularyVersion: "mock-1" }] : [], ingredients, imageIds: [], analysisNameReviews: [], suggestionReviews: [], nutrition: mockNutrition(ingredients), createdAt: loggedAt, updatedAt: loggedAt, deletedAt: null };
  });
}
export function demoDraft(now = new Date()): MealDraft {
  return { name: "Demo lunch", loggedAt: now.toISOString(), timezone: "Europe/Helsinki", mealType: "lunch", notes: null, symptomsAnswer: "unanswered", symptoms: [], ingredients: [{ entryId: mockMealId(500), sourceRecordId: demoFoods[0].sourceRecordId, portion: { kind: "measured", quantity: "150", unit: "g" }, cookingMethod: "boiled", cookingNote: null, origin: "manual_search", scannedGtin: null, suggestionId: null }], imageIds: [], analysisReviews: [] };
}
