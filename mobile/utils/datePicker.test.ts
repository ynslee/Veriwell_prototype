import { clockDialGeometry, formatClockInput, getClockDialValue, getClockDialValueAtPoint, getCalendarMonth, getPickerDate, shiftClockMinute } from "./datePicker";

describe("calendar and clock helpers", () => {
  it("normalizes both hour rings and every minute at resized faces and translated origins", () => {
    for (const size of [248, 186, 124]) {
      const layout = { left: 37, top: 91, width: size, height: size };
      const page = (angle: number, radius: number) => ({
        x: layout.left + (clockDialGeometry.diameter / 2 + Math.sin(angle) * radius) * size / clockDialGeometry.diameter,
        y: layout.top + (clockDialGeometry.diameter / 2 - Math.cos(angle) * radius) * size / clockDialGeometry.diameter
      });
      for (let minute = 0; minute < 60; minute++) {
        const point = page(minute * Math.PI / 30, clockDialGeometry.outerRadius);
        expect(getClockDialValueAtPoint(point.x, point.y, layout, "minute")).toBe(minute);
      }
      for (let hour = 0; hour < 12; hour++) {
        const outer = page(hour * Math.PI / 6, clockDialGeometry.outerRadius);
        const inner = page(hour * Math.PI / 6, clockDialGeometry.innerRadius);
        expect(getClockDialValueAtPoint(outer.x, outer.y, layout, "hour")).toBe(hour || 12);
        expect(getClockDialValueAtPoint(inner.x, inner.y, layout, "hour")).toBe(hour ? hour + 12 : 0);
      }
      expect(getClockDialValueAtPoint(layout.left + size / 2, layout.top + size / 2, layout, "minute")).toBeNull();
    }
    expect(getClockDialValueAtPoint(0, 0, { left: 0, top: 0, width: 0, height: 0 }, "hour")).toBeNull();
  });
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
