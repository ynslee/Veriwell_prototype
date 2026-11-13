import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useMealFlow, type MealFlow } from "../features/meals/hooks/useMealFlow";
import { MealTestProvider, settleMeals } from "../features/meals/__fixtures__/render";
import { createMealApi } from "../features/meals/api/mealApi";
import { createMealService } from "../features/meals/services/mealService";
import { wireFood, wireMeal } from "../features/meals/__fixtures__/wire";
import type { MealBackend } from "../features/meals/hooks/useMeals";
import type { MealDto } from "../features/meals/api/mealDtos";
import i18n from "../src/i18n";

jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: false } }));
let renderer: ReactTestRenderer, model: MealFlow, backend: MealBackend;
function Form() { model = useMealFlow("live-account", jest.fn(), backend); return null; }
afterEach(async () => { act(() => renderer?.unmount()); await i18n.changeLanguage("en"); });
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

it("uses the user's food language across pages and portion details, with English fallback", async () => {
  const food = { ...wireFood, name: "Riisi", localized_names: { fi: "Riisi", sv: "Ris", en: "Rice" } };
  const requests: URL[] = [];
  const fetchImpl = jest.fn(async (url: RequestInfo | URL) => {
    const parsed = new URL(String(url));
    let data: unknown;
    if (parsed.pathname.endsWith("/foods")) {
      requests.push(parsed);
      const older = parsed.searchParams.has("cursor");
      data = { items: [older ? { ...food, localized_names: { en: "English fallback" } } : food], next_cursor: older ? null : "older", partial: false, provider_failures: [] };
    } else if (parsed.pathname.endsWith("/nutrition-display-preferences")) data = { component_codes: ["CHOAVL"], show_macro_split: true, show_gi: false, show_ingredient_breakdown: false, energy_unit: "kcal", revision: 1, updated_at: null };
    else if (parsed.pathname.endsWith("/meal-previews")) data = { input_hash: "0".repeat(64), calculated_at: new Date().toISOString(), ingredients: wireMeal.ingredients, nutrition: wireMeal.nutrition };
    else data = { items: [], next_cursor: null };
    return { ok: true, status: 200, json: async () => data } as Response;
  });
  backend = { accountId: "live-account", service: createMealService(createMealApi({ baseUrl: "https://api.veriwell.test", getAccessToken: async () => "live-token", fetchImpl })) };
  await i18n.changeLanguage("fi-FI");
  await act(async () => { renderer = create(<MealTestProvider><Form /></MealTestProvider>); });
  act(() => model.setQuery("Riisi")); await settleMeals();
  expect(model.results.map(row => row.name)).toEqual(["Riisi"]);
  await act(async () => { await model.loadMoreFoods(); }); await settleMeals();
  expect(model.results.map(row => row.name)).toEqual(["Riisi", "English fallback"]);
  expect(requests.every(url => url.searchParams.get("locale") === "fi")).toBe(true);
  act(() => model.openFood(model.results[0]));
  expect(model.food?.name).toBe("Riisi");
  await act(async () => { await i18n.changeLanguage("sv-SE"); }); await settleMeals();
  expect(model.food?.name).toBe("Ris"); expect(model.results[0].name).toBe("Ris");
  expect(requests.at(-1)?.searchParams.get("locale")).toBe("sv");
  expect(requests.at(-1)?.searchParams.has("cursor")).toBe(false);
  await act(async () => { await i18n.changeLanguage("de-DE"); }); await settleMeals();
  expect(model.food?.name).toBe("Rice"); expect(model.results[0].name).toBe("Rice");
  expect(requests.at(-1)?.searchParams.get("locale")).toBe("en");
  expect(model.food?.sourceRecordId).toBe(wireFood.source_record_id);
  expect(food.name).toBe("Riisi");
});
