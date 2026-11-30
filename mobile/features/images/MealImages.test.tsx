import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { MealImage, MealImages } from "./components/MealImages";
import { useAuth } from "../auth";
import { createImageContentApi } from "./services/imageService";
import type { ImageContentApi } from "./types";

jest.mock("../auth", () => ({ useAuth: jest.fn() }));
jest.mock("../../constants/appConfig", () => ({ appConfig: { apiBaseUrl: "https://api.example.test" } }));
jest.mock("./services/imageService", () => ({ createImageContentApi: jest.fn() }));
const authenticated = (): ReturnType<typeof useAuth> => ({
  status: "authenticated", profile: { id: "owner", email: "owner@example.test", displayName: "Owner", preferredGlucoseUnit: "mmol/L", timezone: "Europe/Helsinki" },
  error: null, clearError: jest.fn(), registerAndSignIn: jest.fn(), signIn: jest.fn(), signOut: jest.fn(),
  getAccessToken: jest.fn(async () => "access"), refreshAccessToken: jest.fn(async () => "refreshed")
});
beforeEach(() => {
  jest.mocked(useAuth).mockReturnValue(authenticated());
  jest.mocked(createImageContentApi).mockReset();
});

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

it("renders only the current meal's ordered images and releases removed copies", async () => {
  const releaseFirst = jest.fn(async () => {}), releaseSecond = jest.fn(async () => {});
  const load = jest.fn<ReturnType<ImageContentApi["load"]>, Parameters<ImageContentApi["load"]>>()
    .mockResolvedValueOnce({ uri: "file:///first-copy", release: releaseFirst })
    .mockResolvedValueOnce({ uri: "file:///second-copy", release: releaseSecond });
  jest.mocked(createImageContentApi).mockReturnValue({ load });
  const tree = await render(<MealImages imageIds={["first", "second"]} />);
  expect((await screen.findAllByLabelText("Your meal photo")).map(node => node.props.source.uri)).toEqual(["file:///first-copy", "file:///second-copy"]);
  expect(load.mock.calls.map(([id]) => id)).toEqual(["first", "second"]);
  await tree.rerender(<MealImages imageIds={["second"]} />);
  expect(screen.getAllByLabelText("Your meal photo").map(node => node.props.source.uri)).toEqual(["file:///second-copy"]);
  expect(releaseFirst).toHaveBeenCalledTimes(1);
  expect(releaseSecond).not.toHaveBeenCalled();
  expect(load).toHaveBeenCalledTimes(2);
  await tree.rerender(<MealImages imageIds={[]} />);
  expect(screen.queryByLabelText("Your meal photo")).toBeNull();
  expect(releaseSecond).toHaveBeenCalledTimes(1);
});

it.each(["account", "sign-out"] as const)("releases a displayed photo on %s change", async change => {
  const auth = authenticated();
  jest.mocked(useAuth).mockReturnValue(auth);
  const release = jest.fn(async () => {}), nextRelease = jest.fn(async () => {});
  const load = jest.fn<ReturnType<ImageContentApi["load"]>, Parameters<ImageContentApi["load"]>>()
    .mockResolvedValueOnce({ uri: "file:///old-account-copy", release })
    .mockResolvedValueOnce({ uri: "file:///new-account-copy", release: nextRelease });
  jest.mocked(createImageContentApi).mockReturnValue({ load });
  const tree = await render(<MealImages imageIds={["image-id"]} />);
  await screen.findByLabelText("Your meal photo");
  jest.mocked(useAuth).mockReturnValue(change === "sign-out"
    ? { ...auth, status: "unauthenticated", profile: null }
    : { ...auth, profile: { ...auth.profile!, id: "another-owner" } });
  await tree.rerender(<MealImages imageIds={["image-id"]} />);
  expect(release).toHaveBeenCalledTimes(1);
  expect(load.mock.calls[0][1].aborted).toBe(true);
  if (change === "sign-out") {
    expect(screen.queryByLabelText("Your meal photo")).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
  } else {
    expect((await screen.findByLabelText("Your meal photo")).props.source).toEqual({ uri: "file:///new-account-copy" });
    expect(load).toHaveBeenCalledTimes(2);
    await tree.unmount();
    expect(nextRelease).toHaveBeenCalledTimes(1);
  }
});

it("retries decode failure and releases the previous local copy", async () => {
  const release = jest.fn(async () => {}), nextRelease = jest.fn(async () => {});
  const load = jest.fn<ReturnType<ImageContentApi["load"]>, Parameters<ImageContentApi["load"]>>()
    .mockResolvedValueOnce({ uri: "file:///broken-copy", release })
    .mockResolvedValueOnce({ uri: "file:///replacement-copy", release: nextRelease });
  const tree = await render(<MealImage id="image-id" api={{ load }} />);
  await fireEvent(await screen.findByLabelText("Your meal photo"), "error");
  expect(await screen.findByRole("alert")).toHaveTextContent("The meal photo could not be loaded.");
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect((await screen.findByLabelText("Your meal photo")).props.source).toEqual({ uri: "file:///replacement-copy" });
  expect(release).toHaveBeenCalledTimes(1);
  await tree.unmount();
  expect(nextRelease).toHaveBeenCalledTimes(1);
});
