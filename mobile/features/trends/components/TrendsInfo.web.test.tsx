import { act } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { TrendsInfo } from "./TrendsInfo";

const { createRoot } = jest.requireActual<{ createRoot: (container: Element) => { render: (node: React.ReactNode) => void; unmount: () => void } }>("react-dom/client");
const webTest = Platform.OS === "web" ? it : it.skip;

webTest("keeps one short explanation hidden and dismisses the information dialog from its icon or backdrop", () => {
  const testEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const priorActEnvironment = testEnvironment.IS_REACT_ACT_ENVIRONMENT;
  testEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div"); document.body.appendChild(container);
  const root = createRoot(container);
  const explanation = "The previous period has only one reading, so there isn't enough data for a meaningful comparison.";
  const query = (label: string) => document.querySelector(`[aria-label="${label}"]`) as HTMLElement | null;
  try {
    act(() => root.render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 640 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}>
      <TrendsInfo iconOnly label="Limited comparison" accessibilityLabel="Comparison information" explanation={explanation} />
    </SafeAreaProvider>));
    expect(document.body.textContent).not.toContain(explanation);
    act(() => query("Comparison information")!.click());
    expect(document.body.textContent).toContain(explanation);
    expect(document.body.textContent!.split(explanation)).toHaveLength(2);
    act(() => query("Close Comparison information")!.click());
    expect(document.body.textContent).not.toContain(explanation);
    act(() => query("Comparison information")!.click());
    act(() => query("Dismiss Comparison information")!.click());
    expect(document.body.textContent).not.toContain(explanation);
    expect(query("Comparison information")!.getAttribute("aria-expanded")).toBe("false");
  } finally {
    act(() => root.unmount()); container.remove();
    testEnvironment.IS_REACT_ACT_ENVIRONMENT = priorActEnvironment;
  }
});
