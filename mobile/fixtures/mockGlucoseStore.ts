import { getMockGlucoseEntries } from "./glucose";
import { mockTags } from "./tags";

/** Shared session-only records for the glucose API and Today demo summary. */
export const mockGlucoseStore = {
  entries: getMockGlucoseEntries(),
  tags: mockTags.map(tag => ({ ...tag }))
};
