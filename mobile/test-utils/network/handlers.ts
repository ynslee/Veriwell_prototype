import { HttpResponse, http } from "msw";
import { wireMeal } from "../../features/meals/__fixtures__/wire";
import { fixture, glucoseEntry, profile, tag, tokens } from "./fixtures";
import { validateResponse, type ResponseKind } from "./contracts";

export const API = "https://api.veriwell.test";
export function json(kind: ResponseKind, body: unknown = fixture(kind), status = 200) {
  validateResponse(kind, body);
  return HttpResponse.json(body as Record<string, unknown>, { status });
}

/** Fresh, test-owned responses. Domain calculations remain the backend's responsibility. */
export function createHandlers() {
  const readings: typeof glucoseEntry[] = [];
  const meals: (typeof wireMeal)[] = [];
  const requests: { method: string; path: string; body: unknown; idempotencyKey?: string | null; authorization?: string | null }[] = [];
  const handlers = [
    http.post(`${API}/api/v1/auth/register/`, async ({ request }) => {
      const body = await request.json() as { displayName: string; email: string };
      requests.push({ method: "POST", path: "/auth/register/", body });
      return json("registration", { ...profile, email: body.email, displayName: body.displayName }, 201);
    }),
    http.post(`${API}/api/v1/auth/token/`, async ({ request }) => {
      requests.push({ method: "POST", path: "/auth/token/", body: await request.json() });
      return json("tokens");
    }),
    http.post(`${API}/api/v1/auth/token/refresh/`, () => json("tokens", { ...tokens, refresh: "rotated-refresh" })),
    http.post(`${API}/api/v1/auth/logout/`, () => new HttpResponse(null, { status: 204 })),
    http.get(`${API}/api/v1/me/`, () => json("profile")),
    http.get(`${API}/api/v1/tags`, () => json("tagPage", { items: [{ ...tag, usage_count: readings.length, recent_usage_count: readings.length }], next_cursor: null })),
    http.get(`${API}/api/v1/glucose-entries`, () => json("glucosePage", { items: readings, next_cursor: null })),
    http.post(`${API}/api/v1/glucose-entries`, async ({ request }) => {
      const body = await request.json() as Record<string, unknown>;
      requests.push({ method: "POST", path: "/glucose-entries", body, authorization: request.headers.get("Authorization") });
      const saved = { ...glucoseEntry, ...body, unit: "mg/dL", value: glucoseEntry.value, measured_at: new Date(String(body.measured_at)).toISOString() } as typeof glucoseEntry;
      readings.push(saved);
      return json("glucoseEntry", saved, 201);
    }),
    http.get(`${API}/api/v1/food-providers`, () => json("providers")),
    http.get(`${API}/api/v1/foods`, () => json("foodPage")),
    http.get(`${API}/api/v1/symptoms`, () => json("symptoms")),
    http.get(`${API}/api/v1/me/nutrition-display-preferences`, () => json("displayPreferences")),
    http.get(`${API}/api/v1/me/today-preferences`, () => json("todayPreferences")),
    http.get(`${API}/api/v1/today`, () => json("today")),
    http.post(`${API}/api/v1/meal-previews`, () => json("mealPreview")),
    http.get(`${API}/api/v1/meals`, () => json("mealPage", { items: meals, next_cursor: null })),
    http.get(`${API}/api/v1/meals/:id`, () => json("meal")),
    http.post(`${API}/api/v1/meals`, async ({ request }) => {
      const body = await request.json() as { name: string; logged_at: string };
      requests.push({ method: "POST", path: "/meals", body, idempotencyKey: request.headers.get("Idempotency-Key"), authorization: request.headers.get("Authorization") });
      const saved = { ...structuredClone(wireMeal), name: body.name, logged_at: body.logged_at };
      meals.push(saved);
      return json("meal", saved, 201);
    })
  ];
  return { handlers, requests };
}
