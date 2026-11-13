import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useMealFlow, type MealFlow } from "../features/meals/hooks/useMealFlow";
import { MealTestProvider, settleMeals } from "../features/meals/__fixtures__/render";
import { createMealApi } from "../features/meals/api/mealApi";
import { createMealService } from "../features/meals/services/mealService";
import { wireFood, wireMeal } from "../features/meals/__fixtures__/wire";
import type { MealBackend } from "../features/meals/hooks/useMeals";
import type { MealDto } from "../features/meals/api/mealDtos";

jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: false } }));
let renderer: ReactTestRenderer, model: MealFlow, backend: MealBackend;
function Form() { model = useMealFlow("live-account", jest.fn(), backend); return null; }
afterEach(() => act(() => renderer?.unmount()));
it("uses authenticated transport for catalogue, preview, save and revision-aware edits", async () => {
  let saved: MealDto | null = null;
  const requests: { path: string; init: RequestInit; body: Record<string, unknown> }[] = [];
  const fetchImpl = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(url)).pathname, body = init?.body ? JSON.parse(String(init.body)) : {};
    requests.push({ path, init: init!, body });
    let data: unknown;
    if (path.endsWith("/food-providers")) data = { items: [] };
    else if (path.endsWith("/foods")) data = { items: [wireFood], next_cursor: null, partial: false, provider_failures: [] };
    else if (path.endsWith("/symptoms")) data = { items: [{ code: "bloating", localized_labels: { en: "Bloating" }, vocabulary_version: "core-1", retired_at: null }] };
    else if (path.endsWith("/nutrition-display-preferences")) data = { component_codes: ["CHOAVL", "PROT", "FAT"], show_macro_split: true, show_gi: true, show_ingredient_breakdown: false, energy_unit: "kcal", revision: 1, updated_at: null };
    else if (path.endsWith("/meal-previews")) data = { input_hash: "0".repeat(64), calculated_at: new Date().toISOString(), ingredients: wireMeal.ingredients, nutrition: wireMeal.nutrition };
    else if (path.endsWith("/meals") && init?.method === "POST") { saved = { ...wireMeal, name: String(body.name), logged_at: String(body.logged_at) }; data = saved; }
    else if (path.endsWith(`/meals/${wireMeal.id}`) && init?.method === "PATCH") { saved = { ...saved!, name: String(body.name), revision: 2 }; data = saved; }
    else if (path.endsWith("/meals")) data = { items: saved ? [saved] : [], next_cursor: null };
    else throw new Error(`Unexpected live request: ${path}`);
    return { ok: true, status: init?.method === "POST" && path.endsWith("/meals") ? 201 : 200, json: async () => data } as Response;
  });
  backend = { accountId: "live-account", service: createMealService(createMealApi({ baseUrl: "https://api.veriwell.test", getAccessToken: async () => "live-token", fetchImpl })) };
  await act(async () => { renderer = create(<MealTestProvider><Form /></MealTestProvider>); }); await settleMeals();
  expect(model.results).toEqual([]); expect(model.session.saved).toEqual([]);
  await act(async () => { model.setQuery("Test"); }); await settleMeals();
  expect(model.results[0].sourceRecordId).toBe(wireFood.source_record_id);
  act(() => model.changeMetadata("name", "Actual lunch")); act(() => model.openFood(model.results[0]));
  act(() => model.changeUnit("g")); act(() => model.setAmount("200")); act(() => model.addPortion());
  act(() => model.toggleSymptom("bloating")); await settleMeals();
  expect(model.totals.carbs).toBe(wireMeal.nutrition.macro_split.items[0].grams);
  await act(async () => { await model.save(); }); await settleMeals();
  const createRequest = requests.find(row => row.path.endsWith("/meals") && row.init.method === "POST")!;
  expect(createRequest.body).toMatchObject({ name: "Actual lunch", meal_type: "other", notes: null, symptoms_answer: "reported", symptoms: [{ symptom_code: "bloating" }], image_ids: [], analysis_reviews: [], ingredients: [{ source_record_id: wireFood.source_record_id, origin: "custom", portion: { kind: "defined", definition_id: wireFood.portions[0].id, quantity: "1", measured_override: { quantity: "200", unit: "g" } } }] });
  expect((createRequest.init.headers as Record<string, string>)["Idempotency-Key"]).toBeTruthy();
  act(() => model.editSaved(model.viewed!)); act(() => model.changeMetadata("name", "Updated lunch")); await act(async () => { await model.save(); });
  const patch = requests.find(row => row.init.method === "PATCH")!;
  expect((patch.init.headers as Record<string, string>)["If-Match"]).toBe('"1"');
  expect(patch.body.ingredients).toEqual([{ entry_id: wireMeal.ingredients[0].entry_id, reuse_snapshot: true }]);
  expect(requests.every(row => (row.init.headers as Record<string, string>).Authorization === "Bearer live-token")).toBe(true);
  expect(model.viewed).toMatchObject({ id: wireMeal.id, revision: 2, name: "Updated lunch" });
});
