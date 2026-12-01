import { getGlucoseFormErrors, validateNewGlucoseForm } from "./glucoseForm";
import type { GlucoseFormDraft } from "../types";
import { getMeasurementDateTimeInputs } from "../../../utils/date";

const now = new Date(2026, 9, 19, 12, 0);
const draft: GlucoseFormDraft = {
  valueInput: "6.4", unit: "mmol/L", context: "fasting",
  dateInput: "19-10-2026", timeInput: "11:00", noteInput: "", tags: []
};

describe("add glucose validation", () => {
  it.each(["115.0", "115.5", "115,5", ".5", "115.", "115,", ".", ",", "@", "115!", "abc", "-2", "1e2"])("rejects non-whole mg/dL input %s", (valueInput) => {
    const result = validateNewGlucoseForm({ ...draft, unit: "mg/dL", valueInput }, now);
    expect(getGlucoseFormErrors(result).valueInput).toBe("Use only number for mg/dL");
  });

  it.each(["@", "6!", "6/4", "6 4", "abc", "-2", "1e2"])("reports invalid mmol/L characters in %s", (valueInput) => {
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, valueInput }, now)).valueInput)
      .toBe("Use only number or . for mmol/L");
  });

  it.each(["6.", "6,", ".", ",", "6..4", "6.,4"])("reports incomplete or malformed mmol/L input %s", (valueInput) => {
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, valueInput }, now)).valueInput)
      .toBe("Not a valid format");
  });

  it.each(["mg/dL", "mmol/L"] as const)("reports zero in %s", (unit) => {
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, unit, valueInput: "0" }, now)).valueInput)
      .toBe(`${unit} value needs to be greater than 0`);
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

  it.each(["2026-10-19", "09-1-2026", "Today", "", "2026/10/19"])("requires DD-MM-YYYY for %s", (dateInput) => {
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, dateInput }, now)).dateInput).toContain("DD-MM-YYYY");
  });

  it.each(["29-02-2026", "30-02-2026", "31-04-2026", "10-00-2026", "01-13-2026", "00-10-2026"])("rejects nonexistent date %s", (dateInput) => {
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, dateInput }, now)).dateInput).toContain("real calendar date");
  });

  it("accepts leap days and the current year but rejects future years and dates", () => {
    expect(validateNewGlucoseForm({ ...draft, dateInput: "29-02-2024" }, now).success).toBe(true);
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, dateInput: "01-01-2027" }, now)).dateInput).toContain("current year");
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, dateInput: "20-10-2026" }, now)).dateInput).toContain("future");
  });

  it("allows the cutoff and preserves the date of an existing older reading", () => {
    const now = new Date("2026-10-19T12:00:00Z");
    const inputs = (instant: string) => {
      const { date, time } = getMeasurementDateTimeInputs(instant);
      return { dateInput: date, timeInput: time };
    };
    const original = inputs("2021-10-18T23:59:00Z");
    const older = { ...draft, ...original };
    expect(validateNewGlucoseForm({ ...draft, ...inputs("2021-10-19T00:00:00Z") }, now).success).toBe(true);
    expect(getGlucoseFormErrors(validateNewGlucoseForm(older, now)).dateInput)
      .toBe("To log a value from more than five years ago, please contact our support team");
    expect(validateNewGlucoseForm(older, now, original).success).toBe(true);
    expect(validateNewGlucoseForm({ ...older, ...inputs("2021-10-17T12:00:00Z") }, now, original).success).toBe(false);
  });

  it("reports value, date, time, and context errors together", () => {
    const errors = getGlucoseFormErrors(validateNewGlucoseForm({
      ...draft, valueInput: "6.44", dateInput: "30-02-2026", timeInput: "25:00", context: null
    }, now));
    expect(Object.keys(errors).sort()).toEqual(["context", "dateInput", "timeInput", "valueInput"]);
  });

  it("attaches a future time today to the time field", () => {
    expect(getGlucoseFormErrors(validateNewGlucoseForm({ ...draft, timeInput: "12:01" }, now)).timeInput).toContain("future");
    expect(validateNewGlucoseForm({ ...draft, timeInput: "12:00" }, now).success).toBe(true);
  });
});
