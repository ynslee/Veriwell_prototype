import { buildMeasuredAt, getMeasurementDateTimeInputs } from "./date";

describe("measurement date inputs", () => {
  it("round-trips local dates without interpreting UTC text as local time", () => {
    const local = new Date(2025, 5, 12, 9, 45);
    const inputs = getMeasurementDateTimeInputs(local.toISOString());
    expect(inputs).toEqual({ date: "2025-06-12", time: "09:45" });
    expect(buildMeasuredAt(inputs.date, inputs.time)).toBe(local.toISOString());
  });

  it("rejects calendar rollover and invalid clock values", () => {
    expect(buildMeasuredAt("2025-02-30", "10:00")).toBeNull();
    expect(buildMeasuredAt("2025-06-12", "24:00")).toBeNull();
    expect(buildMeasuredAt("2025-06-12", "09:60")).toBeNull();
  });
});
