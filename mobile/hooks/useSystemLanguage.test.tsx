import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { AppState, type AppStateStatus } from "react-native";
import { refreshSystemLanguage } from "../src/i18n/languageService";
import { useSystemLanguage } from "./useSystemLanguage";

jest.mock("../src/i18n/languageService", () => ({ refreshSystemLanguage: jest.fn().mockResolvedValue(undefined) }));

it("refreshes on foreground transitions and removes its listener", async () => {
  let change!: (state: AppStateStatus) => void;
  const remove = jest.fn();
  const listen = jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    change = listener;
    return { remove };
  });
  function Root() { useSystemLanguage(); return null; }
  let renderer!: ReactTestRenderer;
  act(() => { renderer = create(<Root />); });
  await act(async () => { change("background"); change("active"); change("active"); });
  expect(refreshSystemLanguage).toHaveBeenCalledTimes(1);
  act(() => renderer.unmount());
  expect(remove).toHaveBeenCalledTimes(1);
  listen.mockRestore();
});
