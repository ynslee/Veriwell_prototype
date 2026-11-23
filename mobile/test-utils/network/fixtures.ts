import { wireFood, wireMeal } from "../../features/meals/__fixtures__/wire";
import { validateResponse, type ResponseKind } from "./contracts";

const at = "2026-11-09T11:00:00Z";
export const profile = {
  id: "00000000-0000-4000-8000-000000000100", email: "person@example.test",
  displayName: "Test Person", preferredGlucoseUnit: "mmol/L", timezone: "UTC"
};
export const tokens = { access: "synthetic-access", refresh: "synthetic-refresh" };
export const tag = {
  id: "00000000-0000-4000-8000-000000000200", name: "Morning walk",
  archived_at: null, created_at: at, updated_at: at
};
export const glucoseEntry = {
  id: "00000000-0000-4000-8000-000000000300", value: 115.2, unit: "mg/dL", context: "fasting",
  measured_at: at, source: "manual", note: "After walking", tag_ids: [tag.id], created_at: at, updated_at: at
};
export const displayPreferences = {
  component_codes: ["CHOAVL", "PROT", "FAT"], show_macro_split: true, show_gi: false,
  show_ingredient_breakdown: false, energy_unit: "kcal", revision: 1, updated_at: null
};
export const today = {
  date: "2026-11-09", timezone: "UTC", as_of: at, day_start: "2026-11-09T00:00:00Z", day_end: "2026-11-10T00:00:00Z",
  widgets: {
    readings_in_range: { status: "available", reading_count: 0, in_range_count: 0, percent: null, low_mg_dl: "72", high_mg_dl: "180" },
    carbohydrate_intake: { completeness: "complete", meal_count: 0, missing_meal_count: 0, total_grams: "0", known_grams: "0", daily_upper_limit_grams: null, percent: null, estimated: false },
    activity: { status: "not_connected" }, insulin_intake: { status: "not_connected" }
  },
  recent_logs: []
};

export const responseFixtures: Record<ResponseKind, unknown> = {
  registration: profile, profile, tokens, glucoseEntry, glucosePage: { items: [glucoseEntry], next_cursor: null },
  tag, tagPage: { items: [{ ...tag, usage_count: 1, recent_usage_count: 1 }], next_cursor: null },
  foodPage: { items: [wireFood], next_cursor: null, partial: false, provider_failures: [] },
  mealPreview: { input_hash: "0".repeat(64), calculated_at: at, ingredients: wireMeal.ingredients, nutrition: wireMeal.nutrition },
  meal: wireMeal, mealPage: { items: [wireMeal], next_cursor: null },
  displayPreferences, providers: { items: [] }, symptoms: { items: [] }, today,
  todayPreferences: { daily_carbohydrate_limit_g: null },
  glucoseError: { error: { code: "VALIDATION_ERROR", message: "Invalid reading.", details: {} } },
  mealError: { error: { code: "REVISION_CONFLICT", message: "Meal changed.", details: {} } },
  authError: { non_field_errors: ["Unable to log in with the supplied credentials."] }
};

export function fixture(kind: ResponseKind) {
  return validateResponse(kind, structuredClone(responseFixtures[kind]));
}
