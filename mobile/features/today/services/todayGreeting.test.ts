import { getTodayGreeting } from "./todayGreeting";

describe("Today greeting", () => {
  it.each([
    [0, 0, "Good morning"],
    [11, 59, "Good morning"],
    [12, 0, "Good afternoon"],
    [17, 59, "Good afternoon"],
    [18, 0, "Good evening"],
    [23, 59, "Good evening"]
  ])("uses device-local time at %i:%i", (hour, minute, greeting) => {
    expect(getTodayGreeting("Dorian", new Date(2026, 9, 26, hour, minute)))
      .toBe(`${greeting}, Dorian`);
  });

  it("capitalises the first letter, preserves the remaining name and trims whitespace", () => {
    expect(getTodayGreeting("  mary Jane  ", new Date(2026, 9, 26, 12)))
      .toBe("Good afternoon, Mary Jane");
  });

  it.each([null, undefined, "", "  "])("omits the name when it is missing (%s)", (name) => {
    expect(getTodayGreeting(name, new Date(2026, 9, 26, 18))).toBe("Good evening");
  });
});
