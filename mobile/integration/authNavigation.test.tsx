import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Redirect, Stack } from "expo-router";
import RootLayout from "../app/_layout";
import IndexRoute from "../app/index";

let mockStatus: "loading" | "unauthenticated" | "authenticated" | "demo" = "loading";
const mockLifecycle = { mounts: 0, unmounts: 0 };
const mockGetAccessToken = async () => null;
const mockRefreshAccessToken = async () => null;

jest.mock("../global.css", () => ({}));
jest.mock("react-native-gesture-handler", () => ({}));
jest.mock("phosphor-react-native", () => ({ ArrowLeftIcon: () => null }));
jest.mock("expo-status-bar", () => ({ StatusBar: () => null }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("../features/glucose", () => ({
  GlucoseProvider: ({ children }: { children: React.ReactNode }) => children,
  useGlucoseBackend: () => undefined
}));
jest.mock("../features/medications/hooks/MedicationProvider", () => ({
  MedicationProvider: ({ children }: { children: React.ReactNode }) => children
}));
jest.mock("../features/auth", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  AuthLoadingScreen: () => null,
  useAuth: () => ({
    status: mockStatus,
    profile: mockStatus === "authenticated" ? { id: "synthetic-user" } : null,
    getAccessToken: mockGetAccessToken, refreshAccessToken: mockRefreshAccessToken
  })
}));
jest.mock("expo-router", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  function Navigator({ children }: { children: React.ReactNode }) {
    React.useEffect(() => {
      mockLifecycle.mounts++;
      return () => { mockLifecycle.unmounts++; };
    }, []);
    return children;
  }
  return {
    Stack: Object.assign(Navigator, {
      Screen: () => null,
      Protected: ({ guard, children }: { guard: boolean; children: React.ReactNode }) => guard ? children : null
    }),
    Redirect: () => null,
    useSegments: () => [],
    router: { back: jest.fn() }
  };
});

let renderer: ReactTestRenderer;
afterEach(async () => { await act(async () => renderer.unmount()); });

function availableScreens() {
  return renderer.root.findAllByType(Stack.Screen).map(screen => screen.props.name);
}

it("renders the navigator in every auth state and resets screen state between accounts", async () => {
  mockLifecycle.mounts = 0;
  mockLifecycle.unmounts = 0;
  mockStatus = "loading";
  await act(async () => { renderer = create(<RootLayout />); });
  expect(availableScreens()).toEqual(["index"]);
  expect(mockLifecycle.mounts).toBe(1);

  mockStatus = "unauthenticated";
  await act(async () => renderer.update(<RootLayout />));
  expect(availableScreens()).toContain("auth/login");
  expect(availableScreens()).not.toContain("(tabs)");

  mockStatus = "authenticated";
  await act(async () => renderer.update(<RootLayout />));
  expect(availableScreens()).toContain("(tabs)");
  expect(availableScreens()).toContain("glucose/add");
  expect(availableScreens()).toContain("meals/add");
  expect(availableScreens()).not.toContain("auth/login");
  expect(mockLifecycle.mounts).toBe(2);
  expect(mockLifecycle.unmounts).toBe(1);

  mockStatus = "unauthenticated";
  await act(async () => renderer.update(<RootLayout />));
  expect(availableScreens()).not.toContain("(tabs)");
  expect(availableScreens()).toContain("auth/login");
  expect(mockLifecycle.mounts).toBe(3);
  expect(mockLifecycle.unmounts).toBe(2);
});

it("waits for restoration before selecting login or Today", async () => {
  mockStatus = "loading";
  await act(async () => { renderer = create(<IndexRoute />); });
  expect(renderer.root.findAllByType(Redirect)).toHaveLength(0);

  mockStatus = "unauthenticated";
  await act(async () => renderer.update(<IndexRoute />));
  expect(renderer.root.findByType(Redirect).props.href).toBe("/auth/login");

  mockStatus = "authenticated";
  await act(async () => renderer.update(<IndexRoute />));
  expect(renderer.root.findByType(Redirect).props.href).toBe("/today");
});
