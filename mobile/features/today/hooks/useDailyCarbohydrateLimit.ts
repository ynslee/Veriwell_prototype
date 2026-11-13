import { useState } from "react";
import { parseDailyCarbohydrateLimit } from "../services/todayPresentation";
import { useTodayPreferences } from "./useTodayPreferences";

export function useDailyCarbohydrateLimit() {
  const { enabled, query, update } = useTodayPreferences();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [saved, setSaved] = useState(false);
  const input = draft ?? query.data?.dailyCarbohydrateLimitGrams ?? "";
  return {
    enabled, input, invalid, saved, loading: query.isPending, loadError: !!query.error,
    saveError: !!update.error, saving: update.isPending, canSave: draft !== null && !!query.data && !update.isPending,
    change(value: string) { setDraft(value); setInvalid(false); setSaved(false); update.reset(); },
    retry: () => { void query.refetch(); },
    async save() {
      const value = parseDailyCarbohydrateLimit(input);
      if (value === undefined) { setInvalid(true); return; }
      try { await update.mutateAsync(value); setDraft(null); setSaved(true); } catch { /* Mutation owns the displayed transport error. */ }
    }
  };
}
