import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { MealImage } from "./components/MealImages";
import type { ImageContentApi } from "./types";

it("renders only retained local content, retries a failed read, and releases the copy on unmount", async () => {
  const release = jest.fn(async () => {});
  const load = jest.fn<ReturnType<ImageContentApi["load"]>, Parameters<ImageContentApi["load"]>>().mockRejectedValueOnce(new Error("Unavailable"))
    .mockResolvedValueOnce({ uri: "file:///private-local-copy", release });
  const tree = await render(<MealImage id="image-id" api={{ load }} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("The meal photo could not be loaded.");
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  const image = await screen.findByLabelText("Your meal photo");
  expect(image.props.source).toEqual({ uri: "file:///private-local-copy" });
  expect(load).toHaveBeenCalledTimes(2);
  await tree.unmount();
  expect(release).toHaveBeenCalledTimes(1);
});

it("aborts a read and releases late content when the meal view disappears", async () => {
  let finish!: (value: { uri: string; release: () => Promise<void> }) => void;
  const load = jest.fn<ReturnType<ImageContentApi["load"]>, Parameters<ImageContentApi["load"]>>().mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const release = jest.fn(async () => {});
  const tree = await render(<MealImage id="image-id" api={{ load }} />);
  const signal = load.mock.calls[0][1];
  await tree.unmount();
  expect(signal.aborted).toBe(true);
  await act(async () => { finish({ uri: "file:///late-copy", release }); });
  expect(release).toHaveBeenCalledTimes(1);
});
