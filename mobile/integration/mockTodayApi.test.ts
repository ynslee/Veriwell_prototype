import { createMockTodayApi } from "../features/today/api/mockTodayApi";
import { createMockGlucoseEntriesApi } from "../features/glucose/api/mockGlucoseEntriesApi";
import { mockTodayMeals, mockDailyCarbohydrateLimitGrams } from "../fixtures/today";
import { todaySummarySchema } from "../features/today/schemas/todayApi";

const filters={timeZone:"Europe/Helsinki",lowMgDl:90,highMgDl:126};
beforeEach(async()=>{jest.useFakeTimers();jest.setSystemTime(new Date("2026-11-09T12:00:00Z"));await createMockTodayApi().setCarbohydrateLimit(mockDailyCarbohydrateLimitGrams);});
afterEach(()=>jest.useRealTimers());
it("generates current-day meals and sample carb intake without a request or credentials",async()=>{
  const fetchSpy=jest.spyOn(globalThis,"fetch").mockRejectedValue(new Error("Unexpected HTTP"));
  try {
    const summary=await createMockTodayApi().getSummary(filters);
    expect(todaySummarySchema.safeParse(summary).success).toBe(true);
    expect(summary.date).toBe("2026-11-09");
    expect(summary.widgets.carbohydrate_intake).toMatchObject({meal_count:2,total_grams:"105",daily_upper_limit_grams:"200",percent:"52.5"});
    expect(summary.recent_logs.some(row=>row.kind==="meal"&&mockTodayMeals.some(meal=>meal.id===row.id))).toBe(true);
    expect(summary.recent_logs.every(row=>Date.parse(row.occurred_at)<=Date.now())).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  } finally {fetchSpy.mockRestore();}
});
it("reflects creates, edits and deletes from the same glucose demo store",async()=>{
  const api=createMockTodayApi(), glucose=createMockGlucoseEntriesApi();
  const before=await api.getSummary(filters);
  const row=await glucose.create({value:108,unit:"mg/dL",context:"fasting",source:"manual",measured_at:"2026-11-09T11:59:00Z",note:null,tag_ids:[]});
  let after=await api.getSummary(filters);
  expect(after.widgets.readings_in_range.reading_count).toBe(before.widgets.readings_in_range.reading_count+1);
  expect(after.widgets.readings_in_range.in_range_count).toBe(before.widgets.readings_in_range.in_range_count!+1);
  expect(after.recent_logs.some(log=>log.id===row.id)).toBe(true);
  await glucose.updateEntry(row.id,{value:180,unit:"mg/dL",context:"fasting",source:"manual",measured_at:row.measured_at,note:null,tag_ids:[]});
  after=await api.getSummary(filters);
  expect(after.widgets.readings_in_range.in_range_count).toBe(before.widgets.readings_in_range.in_range_count);
  await glucose.deleteEntry(row.id);
  expect((await api.getSummary(filters)).widgets.readings_in_range).toEqual(before.widgets.readings_in_range);
});
it("keeps the mock limit across adapters and allows clearing it",async()=>{
  const first=createMockTodayApi(), second=createMockTodayApi();
  await first.setCarbohydrateLimit("150");
  expect((await second.getSummary(filters)).widgets.carbohydrate_intake.percent).toBe("70");
  expect((await second.getPreferences()).daily_carbohydrate_limit_g).toBe("150");
  await second.setCarbohydrateLimit(null);
  const summary=await first.getSummary(filters);
  expect(summary.widgets.carbohydrate_intake.total_grams).toBe("105");
  expect(summary.widgets.carbohydrate_intake.percent).toBeNull();
});
it("follows current dates and DST instead of fixed test-fixture dates",async()=>{
  jest.setSystemTime(new Date("2026-03-29T12:00:00Z"));
  const summary=await createMockTodayApi().getSummary(filters);
  expect(summary.date).toBe("2026-03-29");
  expect(Date.parse(summary.day_end)-Date.parse(summary.day_start)).toBe(23*3600000);
  expect(summary.recent_logs.filter(row=>row.kind==="meal").every(row=>row.occurred_at.startsWith("2026-03-29"))).toBe(true);
});
