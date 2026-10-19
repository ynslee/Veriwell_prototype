import { getGlucoseFormErrors, validateNewGlucoseForm } from "./glucoseForm";
import type { GlucoseFormDraft } from "../types";

const now = new Date(2026, 9, 19, 12, 0);
const draft: GlucoseFormDraft = {
  valueInput: "6.4", unit: "mmol/L", context: "fasting",
  dateInput: "2026-10-19", timeInput: "11:00", noteInput: "", tags: []
};

describe("add glucose validation", () => {
  it.each(["115.0", "115.5", "115,5", ".5"])("rejects decimal mg/dL input %s", (valueInput) => {
    const result = validateNewGlucoseForm({ ...draft, unit: "mg/dL", valueInput }, now);
    expect(getGlucoseFormErrors(result).valueInput).toContain("whole number");
  });

  it.each(["6.44", "6,44", "6.40", "6."])("rejects excessive or incomplete mmol/L precision %s", (valueInput) => {
    expect(validateNewGlucoseForm({ ...draft, valueInput }, now).success).toBe(false);
  });

  it.each(["", "0", "-2", "abc", "1e2", "Infinity"])("rejects invalid glucose input %s", (valueInput) => {
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, valueInput }, now)).valueInput).toBeTruthy();
  });

  it.each(["6", "6.4", "6,4", ".5", " 6.4 "])("accepts mmol/L input %s", (valueInput) => {
    expect(validateNewGlucoseForm({ ...draft, valueInput }, now).success).toBe(true);
  });

  it("accepts whole mg/dL readings", () => {
    expect(validateNewGlucoseForm({ ...draft, unit: "mg/dL", valueInput: "115" }, now).success).toBe(true);
  });

  it.each(["19-10-2026", "2026-1-09", "Today", "", "2026/10/19"])("requires YYYY-MM-DD for %s", (dateInput) => {
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, dateInput }, now)).dateInput).toContain("YYYY-MM-DD");
  });

  it.each(["2026-02-29", "2026-02-30", "2026-04-31", "2026-00-10", "2026-13-01", "2026-10-00"])("rejects nonexistent date %s", (dateInput) => {
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, dateInput }, now)).dateInput).toContain("real calendar date");
  });

  it("accepts leap days and the current year but rejects future years and dates", () => {
    expect(validateNewGlucoseForm({ ...draft, dateInput: "2024-02-29" }, now).success).toBe(true);
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, dateInput: "2027-01-01" }, now)).dateInput).toContain("current year");
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, dateInput: "2026-10-20" }, now)).dateInput).toContain("future");
  });

  it("reports value, date, time, and context errors together", () => {
    const errors = getGlucoseFormErrors(validateNewGlucoseForm({
      ...draft, valueInput: "6.44", dateInput: "2026-02-30", timeInput: "25:00", context: null
    }, now));
    expect(Object.keys(errors).sort()).toEqual(["context", "dateInput", "timeInput", "valueInput"]);
  });

  it("attaches a future time today to the time field", () => {
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, timeInput: "12:01" }, now)).timeInput).toContain("future");
    expect(validateNewGlucoseForm({ ...draft, timeInput: "12:00" }, now).success).toBe(true);
  });
});
