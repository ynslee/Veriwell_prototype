import { act, create } from "react-test-renderer";

import { useGlucose } from "./GlucoseProvider";
import { GlucoseTestProvider as GlucoseProvider } from "../../../test-utils/GlucoseTestProvider";

describe("GlucoseProvider", () => {
  async function renderProvider() {
    let glucoseState: ReturnType<typeof useGlucose> | undefined;

    function Probe() {
      glucoseState = useGlucose();
      return null;
    }

    await act(async () => {
      create(
        <GlucoseProvider>
          <Probe />
        </GlucoseProvider>
      );
      await Promise.resolve();
    });

    return () => glucoseState!;
  }

  it("loads explicitly supplied test measurements in descending time order", async () => {
    const getState = await renderProvider();
    const state = getState();

    expect(state.measurements.length).toBeGreaterThan(0);
    expect(state.latestMeasurement?.id).toBe("mock-today-0930");
    expect(state.latestMeasurement).toEqual(state.measurements[0]);
  });

  it("adds, updates, and deletes a measurement through the local state", async () => {
    const getState = await renderProvider();
    const initialCount = getState().measurements.length;
    const measuredAt = new Date().toISOString();
    let addedId = "";

    act(() => {
      const added = getState().addMeasurement({
        value: 150,
        unit: "mg/dL",
        context: "after_meal",
        measuredAt,
        source: "manual",
        note: "  After breakfast  "
      });
      addedId = added.id;
    });

    expect(getState().measurements).toHaveLength(initialCount + 1);
    const added = getState().measurements.find(({ id }) => id === addedId)!;
    expect(added.note).toBe("After breakfast");
    expect(added.createdAt).toBe(added.updatedAt);
    expect(Number.isFinite(Date.parse(added.createdAt))).toBe(true);

    act(() => {
      getState().updateMeasurement(addedId, { value: 145, context: "before_meal" });
    });

    expect(getState().measurements.find(({ id }) => id === addedId)).toMatchObject({
      id: addedId,
      value: 145,
      context: "before_meal",
      createdAt: added.createdAt,
      measuredAt,
      source: "manual"
    });

    act(() => {
      getState().deleteMeasurement(addedId);
    });

    expect(getState().measurements).toHaveLength(initialCount);
    expect(getState().measurements.some(({ id }) => id === addedId)).toBe(false);
  });

  it("rejects invalid adds and edits without changing records", async () => {
    const getState = await renderProvider();
    const original = getState().measurements;
    expect(() => getState().addMeasurement({ value: -1, unit: "mmol/L", context: "fasting", measuredAt: new Date().toISOString(), source: "manual" })).toThrow();
    expect(() => getState().updateMeasurement(original[0].id, { value: 0 })).toThrow();
    expect(getState().measurements).toBe(original);
  });

  it("preserves the display unit when saving a target", async () => {
    const getState = await renderProvider();
    await act(async () => { getState().setPreferredUnit("mmol/L"); });
    await act(async () => {
      await getState().saveTarget({ low: 80, high: 160, unit: "mg/dL" }, "user");
    });
    expect(getState().target).toEqual({ low: 80, high: 160, unit: "mg/dL" });
    expect(getState().preferredUnit).toBe("mmol/L");
  });

  it("rejects invalid targets without changing settings", async () => {
    const getState = await renderProvider();
    const initialTarget = getState().target;

    await expect(
      getState().saveTarget({ low: 180, high: 70, unit: "mg/dL" }, "user")
    ).rejects.toThrow();
    expect(getState().target).toEqual(initialTarget);
  });
});
