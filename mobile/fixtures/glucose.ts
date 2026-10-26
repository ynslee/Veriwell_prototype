import type { GlucoseEntryResponse } from "../features/glucose/schemas/glucoseApi";
import { mockTags } from "./tags";

/** Two weeks of hourly daytime readings, with repeatable time/value jitter. */
export function getMockGlucoseEntries(now = new Date()): GlucoseEntryResponse[] {
  const entries: GlucoseEntryResponse[] = [];
  for (let daysAgo = 0; daysAgo < 14; daysAgo++) {
    for (let hour = 7; hour <= 24; hour++) {
      const index = daysAgo * 18 + hour - 7;
      // Deterministic jitter keeps reloads stable while avoiding a perfect grid.
      const jitter = (index * 7 + daysAgo * 3) % 17 - 8;
      const minutes = hour === 7 ? Math.abs(jitter) : hour === 24 ? -Math.abs(jitter) : jitter;
      const date = new Date(now);
      date.setDate(date.getDate() - daysAgo);
      date.setHours(hour, minutes, 0, 0);
      // Today's remaining readings appear only once their time has passed.
      if (date > now) continue;
      const measuredAt = date.toISOString();
      const mealRise = [9, 14, 20].reduce((rise, mealHour) =>
        rise + 55 * Math.exp(-((hour - mealHour) ** 2) / 2), 0);
      const valueJitter = (index * 13 + daysAgo * 5) % 25 - 12;
      const value = index % 61 === 17 ? 66 : Math.round(105 + mealRise + 10 * Math.sin(daysAgo * 1.7) + valueJitter);
      const context: GlucoseEntryResponse["context"] = hour === 7 ? "fasting"
        : hour >= 23 ? "bedtime" : [9, 14, 20].includes(hour) ? "after_meal"
          : [8, 13, 19].includes(hour) ? "before_meal" : hour === 17 ? "exercise" : "other";
      entries.push({
        id: `00000000-0000-4000-8000-${String(index + 1000).padStart(12, "0")}`,
        value,
        unit: "mg/dL",
        measured_at: measuredAt,
        context,
        note: index === 0 ? "A longer morning walk followed by breakfast with family. Felt well and wrote this longer note to check wrapping on smaller screens." : index % 2 ? null : "After a meal",
        source: "manual",
        tag_ids: index % 2 ? [] : [mockTags[index % 3 === 0 ? 0 : 1].id],
        created_at: measuredAt,
        updated_at: measuredAt
      });
    }
  }
  return entries.sort((a, b) => b.measured_at.localeCompare(a.measured_at));
}
