import { screen, userEvent } from "@testing-library/react-native";
import { http } from "msw";
import * as SecureStore from "expo-secure-store";
import { renderApp, renderAuthenticatedApp } from "../../test-utils/renderApp";
import { server } from "../../test-utils/network/server";
import { API, createHandlers, json } from "../../test-utils/network/handlers";
import { profile } from "../../test-utils/network/fixtures";

it("signs in through the real auth provider and opens the protected Today route", async () => {
  const user = userEvent.setup();
  await renderApp();
  await user.type(await screen.findByLabelText("Email"), "person@example.test");
  await user.type(screen.getByLabelText("Password"), "Synthetic-passphrase-42!");
  await user.press(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("button", { name: "Add your first glucose measurement" })).toBeOnTheScreen();
  expect(await screen.findByText("No logs today yet.")).toBeOnTheScreen();
  expect(screen.queryByLabelText("Password")).not.toBeOnTheScreen();
});

it("clears credentials and the previous account's readings when signing out and into another account", async () => {
  server.use(http.get(`${API}/api/v1/glucose-entries`, () => json("glucosePage")));
  const user = userEvent.setup();
  await renderAuthenticatedApp();
  expect(await screen.findByText("6.4")).toBeOnTheScreen();
  await user.press(screen.getByRole("tab", { name: "Care" }));
  await user.press(await screen.findByRole("button", { name: "Sign out" }));
  await screen.findByLabelText("Email");
  expect(await SecureStore.getItemAsync("veriwell.auth.refresh-token")).toBeNull();
  expect(screen.queryByText("6.4")).not.toBeOnTheScreen();
  server.use(
    http.post(`${API}/api/v1/auth/token/`, () => json("tokens", { access: "second-access", refresh: "second-refresh" })),
    http.get(`${API}/api/v1/me/`, () => json("profile", { ...profile, id: "00000000-0000-4000-8000-000000000101", email: "second@example.test", displayName: "Second user" })),
    http.get(`${API}/api/v1/glucose-entries`, () => json("glucosePage", { items: [], next_cursor: null }))
  );
  await user.type(screen.getByLabelText("Email"), "second@example.test");
  await user.type(screen.getByLabelText("Password"), "Synthetic-passphrase-42!");
  await user.press(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("button", { name: "Add your first glucose measurement" })).toBeOnTheScreen();
  expect(await screen.findByText("No logs today yet.")).toBeOnTheScreen();
  expect(screen.queryByText("6.4")).not.toBeOnTheScreen();
});

it("validates registration confirmation before sending the signup and opens Today after correction", async () => {
  const api = createHandlers();
  server.use(...api.handlers);
  const user = userEvent.setup();
  await renderApp();
  await user.press(await screen.findByRole("link", { name: "Create account" }));
  await user.type(await screen.findByLabelText("Name"), "Synthetic User");
  await user.type(screen.getByLabelText("Email"), "person@example.test");
  await user.type(screen.getByLabelText("Repeat email"), "different@example.test");
  await user.type(screen.getByLabelText("Password"), "Synthetic-passphrase-42!");
  await user.type(screen.getByLabelText("Repeat password"), "Synthetic-passphrase-42!");
  await user.press(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByText("Email addresses must match.")).toBeOnTheScreen();
  expect(api.requests).toEqual([]);
  await user.clear(screen.getByLabelText("Repeat email"));
  await user.type(screen.getByLabelText("Repeat email"), "person@example.test");
  await user.press(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByText("No logs today yet.")).toBeOnTheScreen();
  expect(api.requests.map(request => request.path)).toEqual(["/auth/register/", "/auth/token/"]);
  expect(screen.queryByLabelText("Password")).not.toBeOnTheScreen();
});

it("keeps a rejected login on the form, clears the password, and allows an explicit retry", async () => {
  let attempts = 0;
  server.use(http.post(`${API}/api/v1/auth/token/`, () => {
    attempts++;
    return attempts === 1 ? json("authError", undefined, 400) : json("tokens");
  }));
  const user = userEvent.setup();
  await renderApp();
  await user.type(await screen.findByLabelText("Email"), "person@example.test");
  await user.type(screen.getByLabelText("Password"), "Wrong synthetic password");
  await user.press(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Unable to log in with the supplied credentials.")).toBeOnTheScreen();
  expect(screen.getByLabelText("Email")).toHaveDisplayValue("person@example.test");
  expect(screen.getByLabelText("Password")).toHaveDisplayValue("");
  expect(attempts).toBe(1);
  expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
  await user.type(screen.getByLabelText("Password"), "Correct synthetic password");
  await user.press(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("No logs today yet.")).toBeOnTheScreen();
  expect(attempts).toBe(2);
  expect(screen.queryByLabelText("Password")).not.toBeOnTheScreen();
});
