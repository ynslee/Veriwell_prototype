/** Illustrative mock adapter calculations only. Live nutrition always comes from the API. */
import { uuid } from "expo";
import type { Food, IngredientInput, IngredientSnapshot, NutritionSummary, PortionSnapshot } from "../types";

const number = (value: number) => String(Number(value.toFixed(8)));
export function mockIngredient(input: IngredientInput, food: Food): IngredientSnapshot {
  const selectedPortion = input.portion;
  const definition = selectedPortion.kind === "defined" ? food.portions.find(row => row.id === selectedPortion.definitionId) : undefined;
  const measured = input.portion.kind === "measured" ? input.portion : input.portion.measuredOverride;
  if (input.portion.kind === "defined" && !definition) throw new Error("PORTION_NOT_FOUND");
  let grams: number | null = null, ml: number | null = null;
  if (measured) {
    const quantity = Number(measured.quantity);
    if (measured.unit === "g" || measured.unit === "kg") grams = quantity * (measured.unit === "kg" ? 1000 : 1);
    else ml = quantity * (measured.unit === "l" ? 1000 : measured.unit === "dl" ? 100 : 1);
  } else if (definition) {
    if (definition.grams !== null) grams = Number(definition.grams) * Number(input.portion.quantity);
    if (definition.millilitres !== null) ml = Number(definition.millilitres) * Number(input.portion.quantity);
  }
  if (food.densityGPerMl !== null) {
    if (grams === null && ml !== null) grams = ml * Number(food.densityGPerMl);
    if (ml === null && grams !== null) ml = grams / Number(food.densityGPerMl);
  }
  const basis = food.basisUnit === "g" ? grams : ml;
  if (basis === null || basis <= 0) throw new Error("PORTION_UNRESOLVED");
  const portion: PortionSnapshot = { input: input.portion, definitionSnapshot: definition ?? null,
    grams: grams === null ? null : number(grams), millilitres: ml === null ? null : number(ml), basisUnit: food.basisUnit, resolvedBasisQuantity: number(basis), estimated: definition?.estimated ?? false,
    conversion: { kind: input.portion.kind === "defined" && measured ? "user" : definition ? "provider" : "exact_unit", reference: "mock-portion-v1", version: "1", retrievedAt: null, estimated: definition?.estimated ?? false, densityGPerMl: food.densityGPerMl, densitySource: food.densityGPerMl === null ? null : "mock-fixture" } };
  return { id: uuid.v4(), entryId: input.entryId, foodId: food.id, sourceRecordId: food.sourceRecordId, name: food.name,
    cookingMethod: input.cookingMethod, cookingNote: input.cookingNote, origin: input.origin, scannedGtin: input.scannedGtin, suggestionId: null,
    source: food.source, portion, giInput: { status: "unavailable", value: null, referenceScale: null, preparation: null, source: null, reason: "policy_disabled" },
    nutrients: food.nutrients.map(row => ({ id: uuid.v4(), component: row.component, per100Value: row.valuePer100, value: row.valuePer100 === null ? null : number(Number(row.valuePer100) * basis / 100), status: row.valuePer100 === null ? "missing" : "estimated", missingReason: row.missingReason, provenance: row.sourceMetadata, calculationVersion: "mock-only-v1" })) };
}
export function mockNutrition(ingredients: IngredientSnapshot[], energyUnit: "kcal" | "kJ" = "kcal"): NutritionSummary {
  const components = new Map(ingredients.flatMap(row => row.nutrients.map(nutrient => [nutrient.component.code, nutrient.component] as const)));
  const nutrients = [...components.values()].map(component => {
    const entries = ingredients.map(row => ({ entryId: row.entryId, nutrient: row.nutrients.find(nutrient => nutrient.component.code === component.code) }));
    const known = entries.filter(row => row.nutrient?.value != null);
    const subtotal = number(known.reduce((sum, row) => sum + Number(row.nutrient!.value), 0));
    return { component, value: known.length === entries.length ? subtotal : null, knownSubtotal: subtotal, knownEntries: known.length, totalEntries: entries.length,
      completeness: known.length === entries.length ? "complete" as const : known.length ? "partial" as const : "unavailable" as const,
      estimated: true, missingEntryIds: entries.filter(row => row.nutrient?.value == null).map(row => row.entryId), calculationVersion: "mock-only-v1" };
  });
  const macros = ["CHOAVL", "PROT", "FAT"].map(code => nutrients.find(row => row.component.code === code));
  const complete = macros.every(row => row?.value != null);
  const denominator = complete ? macros.reduce((sum, row) => sum + Number(row!.value), 0) : null;
  const energy = nutrients.find(row => row.component.code === "ENERC");
  const convertEnergy = (value: string) => number(Number(value) / (energyUnit === "kcal" ? 4.184 : 1));
  return { nutrients, energyDisplay: { value: energy?.value == null ? null : convertEnergy(energy.value), knownSubtotal: convertEnergy(energy?.knownSubtotal ?? "0"), unit: energyUnit, completeness: energy?.completeness ?? "unavailable", estimated: true, derivedFromComponent: "ENERC", conversionVersion: "kj-kcal-4.184-v1" },
    macroSplit: { items: (["CHOAVL", "PROT", "FAT"] as const).map((code, i) => ({ componentCode: code, grams: macros[i]?.value ?? null, knownSubtotalGrams: macros[i]?.knownSubtotal ?? "0", percent: denominator ? number(Number(macros[i]!.value) / denominator * 100) : null })), denominatorGrams: denominator === null ? null : number(denominator), percentageBasis: "weight", denominatorDefinition: "CHOAVL_g + PROT_g + FAT_g", reason: complete ? denominator ? null : "zero_denominator" : "missing_macronutrients", algorithmVersion: "mock-only-v1" },
    gi: { status: "unavailable", value: null, category: null, reason: "policy_disabled", algorithmVersion: "gi-disabled-v1", missingEntryIds: [] },
    derivation: { algorithmVersion: "mock-only-v1", algorithmSha256: "0".repeat(64), decimalPolicy: "mock-8-decimals", inputSnapshotIds: ingredients.map(row => row.id) }, warnings: ["illustrative_mock_data"] };
}
