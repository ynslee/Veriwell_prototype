import { canonicalClockTime, clockInputParts, formatClockTime, formatDateTime, formatTime, parseClockTime } from "./time";

it("renders midnight/noon explicitly in either clock format", () => {
  expect(formatTime("2026-10-26T00:00:00Z", "24h", "UTC")).toBe("00:00");
  expect(formatTime("2026-10-26T12:00:00Z", "24h", "UTC")).toBe("12:00");
  expect(formatTime("2026-10-26T00:00:00Z", "12h", "UTC")).toMatch(/12:00.*AM/);
  expect(formatTime("2026-10-26T12:00:00Z", "12h", "UTC")).toMatch(/12:00.*PM/);
  expect(formatTime("2026-10-26T18:05:00Z", "24h", "Europe/Helsinki")).toBe("20:05");
  const local = new Date(2026, 9, 26, 20, 5);
  expect(formatDateTime(local, "24h")).toContain("20:05");
  expect(formatDateTime(local, "12h")).toMatch(/8:05.*PM/);
});

it("keeps scheduled wall-clock values independent of timezone conversion", () => {
  expect(formatClockTime("8:00 PM", "24h")).toBe("20:00");
  expect(formatClockTime("00:00", "12h")).toMatch(/12:00.*AM/);
  expect(formatClockTime("12:00", "12h")).toMatch(/12:00.*PM/);
  expect(formatClockTime("invalid", "24h")).toBe("invalid");
  expect(clockInputParts("20:05", "12h")).toEqual({ text: "08:05", period: "PM" });
  expect(clockInputParts("12:00 AM", "24h")).toEqual({ text: "00:00", period: "AM" });
});

it("validates clock input before converting to canonical HH:mm", () => {
  expect(parseClockTime("12:00 AM")).toEqual({ hour: 0, minute: 0 });
  expect(parseClockTime("12:00 PM")).toEqual({ hour: 12, minute: 0 });
  expect(parseClockTime("8:15 PM")).toEqual({ hour: 20, minute: 15 });
  for (const value of ["13:00 PM", "00:00 AM", "24:00", "12:60", "8:", ""]) expect(parseClockTime(value)).toBeNull();
  expect(canonicalClockTime(8, 5)).toBe("08:05");
});
