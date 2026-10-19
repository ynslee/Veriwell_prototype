export type HistoryCategory = "All" | "Glucose" | "Meals" | "Meds" | "Activity";
export type HistoryDateOption = "Today" | "Yesterday" | "Last 7 days" | "Last 30 days" | "Custom range";
export type HistoryDateFilter =
  | { kind: Exclude<HistoryDateOption, "Custom range"> }
  | { kind: "Custom range"; start: string; end: string };

export interface HistoryRecord {
  id: string;
  measuredAt: string;
  category: Exclude<HistoryCategory, "All">;
}
