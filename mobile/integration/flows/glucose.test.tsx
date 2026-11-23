import { screen, userEvent } from "@testing-library/react-native";
import { HttpResponse, http } from "msw";
import { renderAuthenticatedApp } from "../../test-utils/renderApp";
import { API, createHandlers, json } from "../../test-utils/network/handlers";
import { server } from "../../test-utils/network/server";
import { requestGate } from "../../test-utils/requestGate";

it("validates a reading before sending it, then saves its context, tag and notes and returns to Today", async () => {
  const api = createHandlers();
  server.use(...api.handlers);
  const user = userEvent.setup();
  await renderAuthenticatedApp();
  await user.press(await screen.findByRole("button", { name: "Add your first glucose measurement" }));
  await screen.findByLabelText("Blood glucose value");
  await user.press(screen.getByRole("button", { name: "Save glucose measurement" }));
  expect(await screen.findByText("Choose a glucose context.")).toBeOnTheScreen();
  expect(api.requests).toEqual([]);
  await user.type(screen.getByLabelText("Blood glucose value"), "6.4");
  await user.press(screen.getByRole("button", { name: "Fasting" }));
  await user.press(screen.getByRole("button", { name: "Tag Morning walk" }));
  await user.press(screen.getByRole("button", { name: "Toggle glucose notes" }));
  await user.type(screen.getByLabelText("Glucose notes"), "After walking");
  await user.press(screen.getByRole("button", { name: "Save glucose measurement" }));
  expect(await screen.findByRole("button", { name: "View glucose history" })).toBeOnTheScreen();
  expect(await screen.findByText("6.4")).toBeOnTheScreen();
  expect(screen.queryByLabelText("Blood glucose value")).not.toBeOnTheScreen();
  expect(api.requests.filter(request => request.path === "/glucose-entries")).toMatchObject([{
    method: "POST", body: { value: 6.4, unit: "mmol/L", context: "fasting", note: "After walking", tag_ids: ["00000000-0000-4000-8000-000000000200"] }
  }]);
});

it("retains a failed glucose draft and never automatically repeats an uncertain write", async () => {
  let writes = 0;
  server.use(http.post(`${API}/api/v1/glucose-entries`, () => { writes++; return HttpResponse.error(); }));
  const user = userEvent.setup();
  await renderAuthenticatedApp();
  await user.press(await screen.findByRole("button", { name: "Add your first glucose measurement" }));
  await user.type(await screen.findByLabelText("Blood glucose value"), "6.4");
  await user.press(screen.getByRole("button", { name: "Fasting" }));
  await user.press(screen.getByRole("button", { name: "Toggle glucose notes" }));
  await user.type(screen.getByLabelText("Glucose notes"), "Keep this draft");
  await user.press(screen.getByRole("button", { name: "Save glucose measurement" }));
  expect(await screen.findByText("Could not reach the VeriWell API.")).toBeOnTheScreen();
  expect(screen.getByLabelText("Blood glucose value")).toHaveDisplayValue("6.4");
  expect(screen.getByLabelText("Glucose notes")).toHaveDisplayValue("Keep this draft");
  expect(screen.getByRole("button", { name: "Save glucose measurement" })).toBeEnabled();
  expect(writes).toBe(1);
});

it("shows loading and a read error without claiming history is empty, then loads on explicit retry", async () => {
  const gate = requestGate();
  let attempts = 0;
  server.use(http.get(`${API}/api/v1/glucose-entries`, async () => {
    attempts++;
    if (attempts === 1) { await gate.response; return json("glucoseError", undefined, 503); }
    return json("glucosePage", { items: [], next_cursor: null });
  }));
  const user = userEvent.setup();
  try {
    await renderAuthenticatedApp();
    expect(await screen.findByLabelText("Loading glucose readings")).toBeOnTheScreen();
    expect(screen.queryByText("No measurements yet.")).not.toBeOnTheScreen();
    gate.release();
    expect(await screen.findByText(/Could not refresh glucose readings/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add your first glucose measurement" })).not.toBeOnTheScreen();
    expect(attempts).toBe(1);
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("button", { name: "Add your first glucose measurement" })).toBeOnTheScreen();
    expect(attempts).toBe(2);
  } finally { gate.release(); }
});
