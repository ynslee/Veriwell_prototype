import { screen, userEvent } from "@testing-library/react-native";
import { renderAuthenticatedApp } from "../../test-utils/renderApp";

export async function openMealSearch(user: ReturnType<typeof userEvent.setup>, startTab?: "Home" | "Review") {
  await renderAuthenticatedApp();
  if (startTab) await user.press(screen.getByRole("tab", { name: startTab }));
  await user.press(screen.getByRole("tab", { name: "Add" }));
  await user.press(await screen.findByRole("button", { name: "Log meal" }));
  await user.type(await screen.findByLabelText("Meal name"), "Test lunch");
  await user.press(screen.getByRole("button", { name: "Log manually" }));
  await user.type(await screen.findByLabelText("Search foods or ingredients"), "Test");
}

export async function reviewMeal(user: ReturnType<typeof userEvent.setup>, startTab?: "Home" | "Review") {
  await openMealSearch(user, startTab);
  await user.press(await screen.findByRole("button", { name: "Add Test food" }));
  await user.press(await screen.findByRole("radio", { name: "Grams (g)" }));
  await user.clear(screen.getByLabelText("Amount"));
  await user.type(screen.getByLabelText("Amount"), "100");
  await user.press(screen.getByRole("button", { name: "Add to meal" }));
  await user.press(await screen.findByRole("button", { name: "Review meal" }));
  await screen.findByRole("button", { name: "Save meal" });
}
