import { useState } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { GlucoseTestProvider as GlucoseProvider } from "../../../test-utils/GlucoseTestProvider";
import { useGlucoseTrendSuggestion } from "./useGlucoseTrendSuggestion";
import type { GlucoseMeasurement, GlucoseTrendSuggestion } from "../types";
import type { GlucoseTrendBackend } from "../services/glucoseTrend";

const measuredAt = new Date(2025, 5, 12, 12, 30).toISOString();
const reading: GlucoseMeasurement = {
  id: "current", value: 6.2, unit: "mmol/L", context: "fasting", measuredAt,
  createdAt: measuredAt, updatedAt: measuredAt, source: "manual"
};
const suggestion: GlucoseTrendSuggestion = {
  trend: "relatively_high", comparedMeasurementId: "earlier", comparedMeasuredAt: new Date(2025, 5, 12, 10, 30).toISOString()
};

describe("server trend suggestions in an editing session", () => {
  let renderer: ReactTestRenderer;
  let state: ReturnType<typeof useGlucoseTrendSuggestion>;
  let changeValue: (value: number) => void;
  function Probe() {
    const [value, setValue] = useState(6.2);
    changeValue = setValue;
    state = useGlucoseTrendSuggestion(reading, value, "mmol/L", measuredAt);
    return null;
  }
  async function render(backend?: GlucoseTrendBackend) {
    await act(async () => { renderer = create(<GlucoseProvider suggestTrendFromBackend={backend}><Probe /></GlucoseProvider>); });
  }
  afterEach(() => { act(() => renderer?.unmount()); });

  it("shows a suggestion first and allows override and return to server suggestion", async () => {
    await render(async () => suggestion);
    expect(state).toMatchObject({ status: "ready", trend: "relatively_high", trendSource: "server" });
    act(() => state.selectTrend("soaring_down"));
    expect(state).toMatchObject({ trend: "soaring_down", trendSource: "user" });
    act(() => state.useServerTrend());
    expect(state).toMatchObject({ trend: "relatively_high", trendSource: "server" });
  });
  it("keeps a manual override when a late server response arrives", async () => {
    let resolve!: (suggestion: GlucoseTrendSuggestion) => void;
    await render(() => new Promise((done) => { resolve = done; }));
    expect(state.status).toBe("loading");
    act(() => state.selectTrend("about_same"));
    await act(async () => { resolve(suggestion); });
    expect(state).toMatchObject({ trend: "about_same", trendSource: "user" });
  });
  it("ignores responses for a value that has since changed", async () => {
    const pending: ((suggestion: GlucoseTrendSuggestion) => void)[] = [];
    await render(() => new Promise((resolve) => { pending.push(resolve); }));
    act(() => changeValue(8));
    await act(async () => { pending[0](suggestion); });
    expect(state.trend).toBeUndefined();
    expect(state.status).toBe("loading");
    await act(async () => { pending[1]({ ...suggestion, trend: "soaring_high" }); });
    expect(state.trend).toBe("soaring_high");
  });
  it("does not invent a trend without a backend or comparable reading", async () => {
    await render();
    expect(state.status).toBe("unavailable");
    expect(state.trend).toBeUndefined();
    act(() => renderer.unmount());
    await render(async () => ({ trend: null }));
    expect(state.status).toBe("empty");
    expect(state.trend).toBeUndefined();
  });
});
