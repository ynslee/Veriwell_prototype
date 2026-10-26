import type { GlucoseTagResponse } from "../features/glucose/schemas/glucoseApi";

export const mockTags: GlucoseTagResponse[] = [
  { id: "00000000-0000-4000-8000-000000000101", name: "Morning walk", archived_at: null, created_at: "2026-01-01T08:00:00.000Z", updated_at: "2026-01-01T08:00:00.000Z" },
  { id: "00000000-0000-4000-8000-000000000102", name: "Weekend breakfast with family", archived_at: null, created_at: "2026-01-01T08:00:00.000Z", updated_at: "2026-01-01T08:00:00.000Z" },
  { id: "00000000-0000-4000-8000-000000000103", name: "Unused tag", archived_at: null, created_at: "2026-01-01T08:00:00.000Z", updated_at: "2026-01-01T08:00:00.000Z" }
];
