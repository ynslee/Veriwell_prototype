/** Synthetic contract fixtures: never seeded as real nutrition records. */
import type { FoodDto, IngredientInputDto, MealCreateDto, MealDto, ComponentDto, SourceTraceDto } from "../api/mealDtos";

export const ids = {
  meal: "00000000-0000-4000-8000-000000000001", entry: "00000000-0000-4000-8000-000000000002",
  food: "00000000-0000-4000-8000-000000000003", source: "00000000-0000-4000-8000-000000000004",
  definition: "00000000-0000-4000-8000-000000000005"
};
const now = "2026-11-09T11:00:00Z";
const trace: SourceTraceDto = { provider_slug: "user-entered", provider_food_id: ids.food,
  dataset_key: "user-entered", data_type: "custom", dataset_version: "1", retrieved_at: now,
  licence_id: "private-user-data", licence_url: "urn:veriwell:licence:private-user-data",
  attribution_text: "Synthetic test data", licence_terms_sha256: "0".repeat(64), mapping_version: "custom-v1",
  raw_payload_sha256: "0".repeat(64), component_catalogue_sha256: null };
const codes = ["CHOAVL", "PROT", "FAT", "ENERC"];
const values = ["30", "20", "10", "1000"];
const component = (code: string): ComponentDto => ({ code, name: code, definition: "Synthetic definition",
  tag_system: "test", tag: code, unit: code === "ENERC" ? "kJ" : "g", dictionary_version: "core-1" });
export const wireFood: FoodDto = { id: ids.food, source_record_id: ids.source, name: "Test food",
  localized_names: { fi: "Test food", fi_FI: "Preserve dictionary keys" }, source: trace,
  basis_quantity: "100", basis_unit: "g",
  nutrients: codes.map((code, i) => ({ component: component(code), value_per_100: values[i], status: "known",
    missing_reason: null, source_metadata: { trace, original_value: values[i], original_unit: code === "ENERC" ? "kJ" : "g",
      original_path: `/nutrients/${i}/value_per_100`, original_basis_quantity: "100", original_basis_unit: "g",
      derivation: { provider_field: "Preserve source metadata keys" } } })),
  portions: [{ id: ids.definition, code: "PORTM", kind: "size", label: "Medium", quantity: "1", unit: "serving",
    grams: "180", millilitres: null, estimated: true, provenance: { kind: "provider", reference: ids.source,
      version: "1", retrieved_at: now, estimated: true, density_g_per_ml: null, density_source: null } }],
  gtin14s: [], package_size: null, density_g_per_ml: null, preparation: "raw", quality_flags: [],
  completeness: { required_component_codes: codes, policy_version: "core-1", known_component_codes: codes,
    missing_component_codes: [], estimated_component_codes: [] }, deleted_at: null };
export const wireIngredient: IngredientInputDto = { entry_id: ids.entry, source_record_id: ids.source,
  portion: { kind: "measured", quantity: "100", unit: "g" }, cooking_method: "raw", cooking_note: null,
  origin: "custom", scanned_gtin: null, suggestion_id: null };
export const wireDraft: MealCreateDto = { name: "Lunch", logged_at: now, timezone: "Europe/Helsinki",
  meal_type: "lunch", notes: null, symptoms_answer: "unanswered", symptoms: [], ingredients: [wireIngredient],
  image_ids: [], analysis_reviews: [] };
export const wireMeal: MealDto = { id: ids.meal, revision: 1, name: "Lunch", logged_at: now,
  timezone: "Europe/Helsinki", meal_type: "lunch", notes: null, symptoms_answer: "unanswered", symptoms: [],
  ingredients: [{ id: ids.entry, entry_id: ids.entry, food_id: ids.food, source_record_id: ids.source,
    name: wireFood.name, cooking_method: "raw", cooking_note: null, origin: "custom", scanned_gtin: null,
    suggestion_id: null, source: trace, portion: { input: wireIngredient.portion, definition_snapshot: null,
      grams: "100", millilitres: null, basis_unit: "g", resolved_basis_quantity: "100", estimated: false,
      conversion: { kind: "exact_unit", reference: "SI-unit-conversion-v1", version: "1", retrieved_at: null,
        estimated: false, density_g_per_ml: null, density_source: null } },
    gi_input: { status: "unavailable", value: null, reference_scale: null, preparation: null, source: null, reason: "policy_disabled" },
    nutrients: wireFood.nutrients.map((r, i) => ({ id: `00000000-0000-4000-8000-${String(i+10).padStart(12,"0")}`,
      component: r.component, per_100_value: r.value_per_100, value: r.value_per_100, status: r.status,
      missing_reason: null, provenance: r.source_metadata, calculation_version: "nutrition-v1" })) }],
  image_ids: [], analysis_name_reviews: [], suggestion_reviews: [],
  nutrition: { nutrients: wireFood.nutrients.map(r => ({ component: r.component, value: r.value_per_100,
    known_subtotal: r.value_per_100!, known_entries: 1, total_entries: 1, completeness: "complete",
    estimated: false, missing_entry_ids: [], calculation_version: "nutrition-v1" })),
    energy_display: { value: "239.00573614", known_subtotal: "239.00573614", unit: "kcal", completeness: "complete",
      estimated: false, derived_from_component: "ENERC", conversion_version: "kj-kcal-4.184-v1" },
    macro_split: { items: codes.slice(0,3).map((code, i) => ({ component_code: code as "CHOAVL" | "PROT" | "FAT",
      grams: values[i], known_subtotal_grams: values[i], percent: ["50","33.33333333","16.66666667"][i] })),
      denominator_grams: "60", percentage_basis: "weight", denominator_definition: "CHOAVL_g + PROT_g + FAT_g",
      reason: null, algorithm_version: "macro-weight-v1" },
    gi: { status: "unavailable", value: null, category: null, reason: "policy_disabled", algorithm_version: "gi-disabled-v1", missing_entry_ids: [] },
    derivation: { algorithm_version: "nutrition-v1", algorithm_sha256: "0".repeat(64), decimal_policy: "ROUND_HALF_UP_8",
      input_snapshot_ids: [] }, warnings: [] },
  created_at: now, updated_at: now, deleted_at: null };
