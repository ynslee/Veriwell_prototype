import { localGlucoseLogs, parseDailyCarbohydrateLimit } from "./todayPresentation";
import { localDayKey } from "./todayClock";

it("uses the IANA calendar date at a timezone boundary", () => {
  const now = new Date("2026-11-08T23:00:00Z");
  expect(localDayKey(now,"Europe/Helsinki")).toBe("2026-11-09");
  expect(localDayKey(now,"America/New_York")).toBe("2026-11-08");
});
it("never fills an empty local day with previous or future readings", () => {
  const base = { value:108, unit:"mg/dL" as const, context:"fasting" as const };
  const readings = [{...base,id:"previous",measuredAt:"2026-11-08T21:59:59Z"},{...base,id:"future",measuredAt:"2026-11-09T12:00:01Z"}];
  expect(localGlucoseLogs(readings,new Date("2026-11-09T12:00:00Z"),"Europe/Helsinki")).toEqual([]);
});
it.each(["0","-1","10.123","NaN","1e2","1000000"])("rejects invalid daily limit %s", value => expect(parseDailyCarbohydrateLimit(value)).toBeUndefined());
it("accepts decimal comma and an explicitly unset limit", () => {
  expect(parseDailyCarbohydrateLimit(" 175,25 ")).toBe("175.25");
  expect(parseDailyCarbohydrateLimit("")).toBeNull();
});
it("orders local records by instant even when timestamps use different offsets", () => {
  const base = { value:108, unit:"mg/dL" as const, context:"fasting" as const };
  const readings = [{...base,id:"older",measuredAt:"2026-11-09T10:00:00+02:00"},{...base,id:"newer",measuredAt:"2026-11-09T09:00:00Z"}];
  expect(localGlucoseLogs(readings,new Date("2026-11-09T12:00:00Z"),"Europe/Helsinki").map(row=>row.id)).toEqual(["newer","older"]);
});
