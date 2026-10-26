import { act, useState } from "react";
import { Platform } from "react-native";
import { GlucoseScatterPlot } from "./GlucoseScatterPlot";
import type { TrendsView } from "../hooks/useTrends";

const { createRoot } = jest.requireActual<{
  createRoot: (container: Element) => { render: (node: React.ReactNode) => void; unmount: () => void };
}>("react-dom/client");

// Run with --preset jest-expo/web to exercise the real DOM/SVG implementation.
const webTest = Platform.OS === "web" ? it : it.skip;
webTest("renders selectable scatter points on web without leaking native SVG props", () => {
  const selectPoint = jest.fn();
  const point = { id: "manual-reading", value: 108, timestamp: new Date(2026, 9, 19, 10).getTime(), dateTime: "19 Oct 2026, 10:00", contextLabel: "Fasting" };
  const model = {
    bounds: { start: new Date(2026, 9, 19).getTime(), end: new Date(2026, 9, 20).getTime(), days: 1 },
    summary: { count: 1, points: [point], average: 108, recordedDays: 1 },
    comparison: { previous: { count: 0 }, level: 0 }, unit: "mg/dL", selected: null,
    selectPoint, previousPoint: jest.fn(), nextPoint: jest.fn(),
    formatValue: (value: number) => `${Math.round(value)} mg/dL`,
    formatNumber: (value: number) => String(Math.round(value))
  } as unknown as TrendsView;
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const errors = jest.spyOn(console, "error").mockImplementation(() => {});
  function InteractiveChart() {
    const [selected, setSelected] = useState<typeof point | null>(null);
    return <GlucoseScatterPlot model={{ ...model, selected, selectedIndex: 0, clearSelection: () => setSelected(null), selectPoint: (id) => { selectPoint(id); setSelected((previous) => previous ? null : point); } }} />;
  }
  try {
    act(() => root.render(<InteractiveChart />));
    const dot = container.querySelector("circle")!;
    expect(dot).not.toBeNull();
    expect(dot.hasAttribute("accessible")).toBe(false);
    const button = container.querySelector('[role="button"][aria-label^="Reading 108 mg/dL"]') as HTMLElement;
    expect(button).not.toBeNull();
    expect(button.style.position).toBe("absolute");
    expect(button.style.width).toBe("44px");
    expect(button.style.height).toBe("44px");
    expect(parseFloat(button.style.left) + 22).toBeCloseTo(Number(dot.getAttribute("cx")));
    expect(parseFloat(button.style.top) + 22).toBeCloseTo(Number(dot.getAttribute("cy")));
    act(() => button.click());
    expect(selectPoint).toHaveBeenCalledWith("manual-reading");
    expect(container.querySelector('[data-testid="scatter-tooltip"]')?.textContent).toContain("108 mg/dL");
    expect(container.querySelector('[data-testid="scatter-tooltip"]')?.textContent).toContain("Fasting");
    act(() => button.click());
    expect(container.querySelector('[data-testid="scatter-tooltip"]')).toBeNull();
    act(() => button.click());
    act(() => (container.querySelector('[data-testid="scatter-background"]') as HTMLElement).click());
    expect(container.querySelector('[data-testid="scatter-tooltip"]')).toBeNull();
    expect(errors.mock.calls.flat().join(" ")).not.toMatch(/non-boolean attribute|Unknown event handler property|onResponder|onStartShouldSetResponder/);
  } finally {
    act(() => root.unmount());
    container.remove();
    errors.mockRestore();
  }
});
