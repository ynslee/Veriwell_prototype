import type { GlucoseEntryResponse } from "../features/glucose/schemas/glucoseApi";
import { mockTags } from "./tags";

/** Relative dates keep Today and History useful whenever development starts. */
export function getMockGlucoseEntries(now = new Date()): GlucoseEntryResponse[] {
  return Array.from({ length: 56 }, (_, index): GlucoseEntryResponse => {
    const date = new Date(now);
    date.setDate(date.getDate() - Math.floor(index / 3));
    date.setHours([7, 13, 20][index % 3], 0, 0, 0);
    const measuredAt = date.toISOString();
    return {
      id: `00000000-0000-4000-8000-${String(index + 1000).padStart(12, "0")}`,
      value: [112, 195, 68, 145, 126, 92][index % 6],
      unit: "mg/dL",
      measured_at: measuredAt,
      context: index % 3 === 0 ? "fasting" : "after_meal",
      note: index === 0 ? "A longer morning walk followed by breakfast with family. Felt well and wrote this longer note to check wrapping on smaller screens." : index % 2 ? null : "After a meal",
      source: "manual",
      tag_ids: index % 2 ? [] : [mockTags[index % 3 === 0 ? 0 : 1].id],
      created_at: measuredAt,
      updated_at: measuredAt
    };
  }).sort((a, b) => b.measured_at.localeCompare(a.measured_at));
}
