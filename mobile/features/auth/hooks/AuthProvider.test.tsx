import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useEffect } from "react";
import { AuthProvider, useAuth } from "./AuthProvider";
import { getAppAuthSession } from "../services/authSession";

jest.mock("../services/authSession", () => ({ getAppAuthSession: jest.fn(), getInitialAuthProfile: () => null }));
jest.mock("../../../constants/appConfig", () => ({ appConfig: { useMocks: false } }));
const profile = {
  id: "c124bca0-59fd-4685-8a78-99fd8dd3f100", email: "person@example.test",
  displayName: "Person", preferredGlucoseUnit: "mmol/L" as const, timezone: "Europe/Helsinki"
};
const previousUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
let renderer: ReactTestRenderer;
let auth: ReturnType<typeof useAuth>;
function Probe() {
  const current = useAuth();
  useEffect(() => { auth = current; });
  return null;
}
afterEach(async () => {
  await act(async () => renderer?.unmount());
  if (previousUrl === undefined) delete process.env.EXPO_PUBLIC_API_BASE_URL;
  else process.env.EXPO_PUBLIC_API_BASE_URL = previousUrl;
});

it("clears the profile and leaves authenticated routes when the session expires", async () => {
  process.env.EXPO_PUBLIC_API_BASE_URL = "https://api.test";
  let invalidate!: () => void;
  const unsubscribe = jest.fn();
  jest.mocked(getAppAuthSession).mockReturnValue({
    restore: jest.fn(async () => profile),
    subscribeInvalidation: jest.fn(listener => { invalidate = listener; return unsubscribe; })
  } as unknown as ReturnType<typeof getAppAuthSession>);
  await act(async () => { renderer = create(<AuthProvider><Probe /></AuthProvider>); });
  expect(auth.status).toBe("authenticated");
  await act(async () => { invalidate(); });
  expect(auth.status).toBe("unauthenticated");
  expect(auth.profile).toBeNull();
  await act(async () => renderer.unmount());
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});

it("does not restore a stale profile after logout", async () => {
  process.env.EXPO_PUBLIC_API_BASE_URL = "https://api.test";
  let finish!: (value: typeof profile) => void;
  jest.mocked(getAppAuthSession).mockReturnValue({
    restore: jest.fn(() => new Promise(resolve => { finish = resolve; })),
    subscribeInvalidation: jest.fn(() => () => undefined),
    signOut: jest.fn(async () => undefined)
  } as unknown as ReturnType<typeof getAppAuthSession>);
  await act(async () => { renderer = create(<AuthProvider><Probe /></AuthProvider>); });
  await act(async () => { await auth.signOut(); });
  await act(async () => { finish(profile); });
  expect(auth.status).toBe("unauthenticated");
  expect(auth.profile).toBeNull();
});
