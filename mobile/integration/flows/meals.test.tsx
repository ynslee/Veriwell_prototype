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
  await reviewMeal(user, "Review");
  expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
  expect(api.requests.filter(request => request.path === "/meals")).toEqual([]);
  await user.press(screen.getByRole("button", { name: "Save meal" }));
  expect(await screen.findByRole("header", { name: "Meal saved" })).toBeOnTheScreen();
  const saves = api.requests.filter(request => request.path === "/meals");
  expect(saves).toHaveLength(1);
  expect(saves[0]).toMatchObject({ authorization: "Bearer synthetic-access", body: { name: "Test lunch", ingredients: [{ source_record_id: "00000000-0000-4000-8000-000000000004" }] } });
  expect(saves[0].idempotencyKey).toMatch(/^[A-Za-z0-9._:-]+$/);
  expect(screen.getByText("Test lunch")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Go to home" })).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "View saved meals" }));
  expect(await screen.findByRole("header", { name: "Saved meals" })).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Close" }));
  expect(await screen.findByRole("tab", { name: "Home", selected: true })).toBeOnTheScreen();
});

it("cancels meal logging from an ingredient portion and returns to Home without saving", async () => {
  const api = createHandlers();
  server.use(...api.handlers);
  const user = userEvent.setup();
  await openMealSearch(user, "Review");
  expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
  await user.press(await screen.findByRole("button", { name: "Add Test food" }));
  expect(await screen.findByRole("header", { name: "Ingredient portion" })).toBeOnTheScreen();
  expect(screen.queryByText("Cancel")).toBeNull();
  await user.press(screen.getByRole("button", { name: "Cancel" }));
  expect(await screen.findByRole("tab", { name: "Home", selected: true })).toBeOnTheScreen();
  expect(api.requests.filter(request => request.path === "/meals")).toEqual([]);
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
    const customAction = { name: "Add a custom ingredient" };
    expect(screen.queryByRole("button", customAction)).toBeNull();
    gate.release();
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.queryByRole("button", customAction)).toBeNull();
    await user.press(retry);
    expect(await screen.findByText("No foods match. Try another search or add a custom ingredient.")).toBeOnTheScreen();
    expect(screen.getByText("Can’t find an ingredient?")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", customAction));
    const name = await screen.findByLabelText("Ingredient name");
    expect(name).toHaveDisplayValue("Test");
    await user.clear(name);
    await user.type(name, "Custom ingredient");
    expect(name).toHaveDisplayValue("Custom ingredient");
    await user.press(screen.getAllByRole("button", { name: "Close" })[0]);
    expect(screen.getByLabelText("Search foods or ingredients")).toHaveDisplayValue("Test");
    await user.clear(screen.getByLabelText("Search foods or ingredients"));
    expect(screen.queryByRole("button", customAction)).toBeNull();
    await user.type(screen.getByLabelText("Search foods or ingredients"), "Food");
    expect(await screen.findByRole("button", { name: "Add Test food" })).toBeOnTheScreen();
    expect(screen.getByText("Can’t find an ingredient?")).toBeOnTheScreen();
    expect(screen.getByRole("button", customAction)).toBeOnTheScreen();
    expect(screen.queryByText("No foods match. Try another search or add a custom ingredient.")).toBeNull();
    await user.clear(screen.getByLabelText("Search foods or ingredients"));
    await user.type(screen.getByLabelText("Search foods or ingredients"), "TEST FOOD");
    const match = await screen.findByRole("button", { name: "Add Test food" });
    expect(screen.queryByText("Can’t find an ingredient?")).toBeNull();
    expect(screen.queryByRole("button", customAction)).toBeNull();
    await user.press(match);
    await user.press(screen.getByRole("button", { name: "Back to ingredients" }));
    await user.press(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByLabelText("Meal name")).toHaveDisplayValue("Test lunch");
    expect(searches).toBe(4);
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
