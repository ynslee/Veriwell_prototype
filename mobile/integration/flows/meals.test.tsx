import { screen, userEvent } from "@testing-library/react-native";
import { HttpResponse, http } from "msw";
import { wireMeal } from "../../features/meals/__fixtures__/wire";
import { API, createHandlers, json } from "../../test-utils/network/handlers";
import { server } from "../../test-utils/network/server";
import { requestGate } from "../../test-utils/requestGate";
import { openMealSearch, reviewMeal } from "./mealSteps";

it("searches a food, selects its portion, reviews and saves a meal through authenticated HTTP", async () => {
  const api = createHandlers();
  server.use(...api.handlers);
  const user = userEvent.setup();
  await reviewMeal(user);
  expect(api.requests.filter(request => request.path === "/meals")).toEqual([]);
  await user.press(screen.getByRole("button", { name: "Save meal" }));
  expect(await screen.findByRole("header", { name: "Meal saved" })).toBeOnTheScreen();
  const saves = api.requests.filter(request => request.path === "/meals");
  expect(saves).toHaveLength(1);
  expect(saves[0]).toMatchObject({ authorization: "Bearer synthetic-access", body: { name: "Test lunch", ingredients: [{ source_record_id: "00000000-0000-4000-8000-000000000004" }] } });
  expect(saves[0].idempotencyKey).toMatch(/^[A-Za-z0-9._:-]+$/);
  expect(screen.getByText("Test lunch")).toBeOnTheScreen();
});

it("distinguishes loading, failed and empty food searches and recovers without losing the meal name", async () => {
  const gate = requestGate();
  let searches = 0;
  server.use(http.get(`${API}/api/v1/foods`, async () => {
    searches++;
    if (searches === 1) {
      await gate.response;
      return json("mealError", { error: { code: "SOURCE_UNAVAILABLE", message: "Food source unavailable.", details: {} } }, 503);
    }
    if (searches === 2) return json("foodPage", { items: [], next_cursor: null, partial: false, provider_failures: [] });
    return json("foodPage");
  }));
  const user = userEvent.setup();
  try {
    await openMealSearch(user);
    expect(await screen.findByLabelText("Loading foods")).toBeOnTheScreen();
    gate.release();
    await user.press(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No foods match. Try another search or add a custom ingredient.")).toBeOnTheScreen();
    await user.clear(screen.getByLabelText("Search foods or ingredients"));
    await user.type(screen.getByLabelText("Search foods or ingredients"), "Food");
    await user.press(await screen.findByRole("button", { name: "Add Test food" }));
    await user.press(screen.getByRole("button", { name: "Back to ingredients" }));
    await user.press(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByLabelText("Meal name")).toHaveDisplayValue("Test lunch");
    expect(searches).toBe(3);
  } finally { gate.release(); }
});

it("keeps an uncertain meal save on review and reuses its idempotency key on explicit retry", async () => {
  const keys: (string | null)[] = [];
  server.use(http.post(`${API}/api/v1/meals`, async ({ request }) => {
    keys.push(request.headers.get("Idempotency-Key"));
    if (keys.length === 1) return HttpResponse.error();
    const body = await request.json() as { name: string; logged_at: string };
    return json("meal", { ...wireMeal, name: body.name, logged_at: body.logged_at }, 201);
  }));
  const user = userEvent.setup();
  await reviewMeal(user);
  await user.press(screen.getByRole("button", { name: "Save meal" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Could not save the meal\./);
  expect(screen.getByRole("button", { name: "Save meal" })).toBeEnabled();
  expect(screen.getByText("Test lunch")).toBeOnTheScreen();
  expect(keys).toHaveLength(1);
  await user.press(screen.getByRole("button", { name: "Save meal" }));
  expect(await screen.findByRole("header", { name: "Meal saved" })).toBeOnTheScreen();
  expect(keys[0]).toMatch(/^[A-Za-z0-9._:-]+$/);
  expect(keys).toEqual([keys[0], keys[0]]);
});
