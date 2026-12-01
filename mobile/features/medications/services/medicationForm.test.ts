import { isMedicationDate, isMedicationQuantity, isMedicationStrength } from "./medicationForm";

it("accepts only real dates in the medication form's day.month.year format", () => {
  expect(isMedicationDate("29.02.2024")).toBe(true);
  expect(isMedicationDate("29.02.2025")).toBe(false);
  expect(isMedicationDate("2024-02-29")).toBe(false);
});

it("accepts positive decimal strengths and schedule quantities with optional units", () => {
  expect(isMedicationStrength("0,5")).toBe(true);
  expect(isMedicationStrength("0x10")).toBe(false);
  expect(isMedicationStrength("500 mg")).toBe(false);
  expect(isMedicationQuantity("1 tabletti")).toBe(true);
  expect(isMedicationQuantity("0.5")).toBe(true);
  expect(isMedicationQuantity("0 pills")).toBe(false);
  expect(isMedicationQuantity("1 pill 2")).toBe(false);
});
