import { buildGlucoseTrendRequest, requestGlucoseTrend } from "./glucoseTrend";
import type { GlucoseTrendSuggestion } from "../types";

const measuredAt = new Date(2025, 5, 12, 12, 30).toISOString();
const comparedMeasuredAt = new Date(2025, 5, 12, 10, 30).toISOString();
const request = buildGlucoseTrendRequest("current", { value: 6.2, unit: "mmol/L", measuredAt })!;
const suggestion: GlucoseTrendSuggestion = { trend: "relatively_high", comparedMeasurementId: "earlier", comparedMeasuredAt };

describe("server trend contract", () => {
  it("supplies the reading and its local-day comparison window without calculating trend", () => {
    expect(request.dayStartAt).toBe(new Date(2025, 5, 12).toISOString());
    expect(request).toMatchObject({ measurementId: "current", value: 6.2, unit: "mmol/L", measuredAt });
    expect(request.timeZone).toBeTruthy();
    expect(buildGlucoseTrendRequest("current", { value: -1, unit: "mmol/L", measuredAt })).toBeNull();
  });
  it("accepts a valid server suggestion and allows no available comparison", async () => {
    await expect(requestGlucoseTrend(async () => suggestion, request)).resolves.toEqual(suggestion);
    await expect(requestGlucoseTrend(async () => ({ trend: null }), request)).resolves.toEqual({ trend: null });
    await expect(requestGlucoseTrend(undefined, request)).resolves.toBeNull();
  });
  it("rejects comparisons outside the day, against itself, at a later time, and invalid trends", async () => {
    for (const invalid of [
      { ...suggestion, comparedMeasurementId: "current" },
      { ...suggestion, comparedMeasuredAt: new Date(2025, 5, 11, 23, 59).toISOString() },
      { ...suggestion, comparedMeasuredAt: measuredAt },
      { ...suggestion, comparedMeasuredAt: "bad" },
      { ...suggestion, trend: "unknown" as never }
    ]) await expect(requestGlucoseTrend(async () => invalid, request)).rejects.toThrow();
  });
});
