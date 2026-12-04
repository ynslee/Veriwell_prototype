import { screen, userEvent } from "@testing-library/react-native";
import { renderAuthenticatedApp } from "../../test-utils/renderApp";

it.each(["Health areas", "Add"])("opens medications through %s and offers dose logging and setup", async (entry) => {
  const user = userEvent.setup();
  await renderAuthenticatedApp();
  if (entry === "Health areas") {
    await user.press(screen.getByRole("button", { name: "Open health area menu" }));
    await user.press(screen.getByRole("menuitem", { name: "Health area Medication" }));
  } else {
    await user.press(screen.getByRole("tab", { name: "Add" }));
    await user.press(await screen.findByRole("button", { name: "Medications" }));
  }
  expect(await screen.findByText("My Medications")).toBeOnTheScreen();
  expect(screen.getAllByRole("button", { name: /^Log .+/ }).length).toBeGreaterThan(0);
  await user.press(screen.getByRole("button", { name: "Add medication" }));
  expect(await screen.findByLabelText("Medication Name *")).toBeOnTheScreen();
});
