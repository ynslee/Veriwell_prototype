import { formatClockInput, getClockDialValue, getCalendarMonth, getPickerDate, shiftClockMinute } from "./datePicker";

describe("calendar and clock helpers", () => {
  it("maps every minute and both hour rings from touch coordinates", () => {
    for (let minute = 0; minute < 60; minute += 1) {
      const angle = minute * Math.PI / 30;
      expect(getClockDialValue(Math.sin(angle) * 96, -Math.cos(angle) * 96, "minute")).toBe(minute);
    }
    for (let hour = 0; hour < 12; hour += 1) {
      const angle = hour * Math.PI / 6;
      expect(getClockDialValue(Math.sin(angle) * 96, -Math.cos(angle) * 96, "hour")).toBe(hour || 12);
      expect(getClockDialValue(Math.sin(angle) * 60, -Math.cos(angle) * 60, "hour")).toBe(hour === 0 ? 0 : hour + 12);
    }
    expect(getClockDialValue(-1, -114, "minute")).toBe(0);
    expect(getClockDialValue(0, 0, "hour")).toBeNull();
  });
  it("builds Monday-first calendar rows and handles leap years", () => {
    const february = getCalendarMonth(2024, 1, new Date(2024, 1, 15));
    expect(february.days.filter(Boolean)).toHaveLength(29);
    expect(february.days[0]).toBeNull();
    expect(february.days[3]).toMatchObject({ day: 1, date: "01-02-2024", future: false });
    expect(february.days.find((day) => day?.day === 16)?.future).toBe(true);
  });
  it("adjusts minutes across hour and midnight boundaries", () => {
    expect(shiftClockMinute(9, 59, 1)).toEqual({ hour: 10, minute: 0 });
    expect(shiftClockMinute(0, 0, -1)).toEqual({ hour: 23, minute: 59 });
    expect(shiftClockMinute(23, 59, 1)).toEqual({ hour: 0, minute: 0 });
  });
  it("compares calendar dates across month and year boundaries", () => {
    const now = new Date(2025, 0, 15);
    expect(getCalendarMonth(2024, 11, now).days.find((day) => day?.day === 31)?.future).toBe(false);
    expect(getCalendarMonth(2025, 1, now).days.find((day) => day?.day === 1)?.future).toBe(true);
    expect(getCalendarMonth(2025, 0, now).days.find((day) => day?.day === 15)?.future).toBe(false);
  });
  it("formats clock selections as 24-hour text and seeds dates from manual input", () => {
    expect(formatClockInput(0, 5)).toBe("00:05");
    expect(formatClockInput(23, 59)).toBe("23:59");
    const date = getPickerDate("12-06-2025");
    expect(date.getFullYear()).toBe(2025);
    expect(date.getMonth()).toBe(5);
    expect(date.getDate()).toBe(12);
    expect(Number.isFinite(getPickerDate("invalid").getTime())).toBe(true);
  });
});
