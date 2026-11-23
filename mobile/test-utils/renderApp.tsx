import { getMockContext } from "expo-router/testing-library";
import { ExpoRoot } from "expo-router";
import { render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { tokens } from "./network/fixtures";

/** Actual route files, layouts, providers and protected navigation. */
export async function renderApp(initialUrl = "/") {
  // renderRouter forces fake timers, which can strand an in-flight restore request.
  // Use its real route context with ExpoRoot so bootstrap and HTTP keep the same clock.
  return render(<ExpoRoot context={getMockContext("./app")} location={initialUrl} />);
}

export async function renderAuthenticatedApp() {
  // Exercise the actual refresh/storage bootstrap, without repeating login in every flow.
  await SecureStore.setItemAsync("veriwell.auth.refresh-token", tokens.refresh);
  const result = await renderApp();
  await screen.findByText("No logs today yet.");
  return result;
}
