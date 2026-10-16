import { act, create } from "react-test-renderer";

import { GlucoseProvider, useGlucose } from "./GlucoseProvider";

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

  it("loads mock measurements in descending time order", async () => {
    const getState = await renderProvider();
    const state = getState();

    expect(state.measurements.length).toBeGreaterThan(0);
    expect(state.latestMeasurement?.id).toBe("mock-today-0930");
    expect(state.latestMeasurement).toEqual(state.measurements[0]);
  });

  it("adds, updates, and deletes a measurement through the local state", async () => {
    const getState = await renderProvider();
    const initialCount = getState().measurements.length;
    // Keep the new reading newer than the mock data, regardless of today's date.
    const measuredAt = new Date(
      new Date(getState().latestMeasurement!.measuredAt).getTime() + 60_000
    ).toISOString();
    let addedId = "";

    act(() => {
      const added = getState().addMeasurement({
        value: 150,
        unit: "mg/dL",
        context: "after_meal",
        measuredAt
      });
      addedId = added.id;
    });

    expect(getState().measurements).toHaveLength(initialCount + 1);
    expect(getState().latestMeasurement?.id).toBe(addedId);

    act(() => {
      getState().updateMeasurement(addedId, { value: 145, context: "before_meal" });
    });

    expect(getState().measurements[0]).toMatchObject({
      id: addedId,
      value: 145,
      context: "before_meal"
    });

    act(() => {
      getState().deleteMeasurement(addedId);
    });

    expect(getState().measurements).toHaveLength(initialCount);
    expect(getState().measurements.some(({ id }) => id === addedId)).toBe(false);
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
