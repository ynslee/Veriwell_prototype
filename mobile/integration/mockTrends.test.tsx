import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text as NativeText } from "react-native";
import { AuthProvider } from "../features/auth";
import { GlucoseTestProvider } from "../test-utils/GlucoseTestProvider";
import { TrendsScreen } from "../features/trends/components/TrendsScreen";
import { GlucoseScatterPlot } from "../features/trends/components/GlucoseScatterPlot";
import { settleMeals } from "../features/meals/__fixtures__/render";

jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: true, apiBaseUrl: "https://must-not-be-contacted.invalid" } }));
jest.mock("expo-router", () => ({ useRouter: () => ({ setParams: jest.fn() }), useFocusEffect: (callback: () => void) => jest.requireActual("react").useEffect(callback, [callback]) }));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
let renderer: ReactTestRenderer;
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });
it("keeps the actual start:mock Trends screen login-free, offline and explicitly illustrative", async () => {
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("No HTTP in mock mode"));
  await act(async () => { renderer = create(<AuthProvider><GlucoseTestProvider><TrendsScreen /></GlucoseTestProvider></AuthProvider>); }); await settleMeals();
  const model = renderer.root.findByType(GlucoseScatterPlot).props.model;
  expect(model.isDemo).toBe(true); expect(model.summary.count).toBeGreaterThan(0);
  expect(renderer.root.findAllByType(NativeText).some(node => node.props.children === "Example data · Illustrative comparison only")).toBe(true);
  expect(network).not.toHaveBeenCalled();
});
