import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useGlucose } from "../../glucose";
import { useAppMealBackend, useMealHistory } from "../../meals";
import { getHistoryDateBounds, getHistoryGroups, reviewRecords } from "../services/history";
import { useHistoryFilters } from "./useHistoryFilters";

export function useReviewHistory() {
  const filters = useHistoryFilters();
  const glucose = useGlucose();
  const backend = useAppMealBackend();
  const [now, setNow] = useState(() => new Date());
  const bounds = getHistoryDateBounds(filters.dateFilter, now);
  const showMeals = filters.category === "All" || filters.category === "Meals";
  const showGlucose = filters.category === "All" || filters.category === "Glucose";
  const range = bounds ? { from: new Date(bounds.start).toISOString(), to: new Date(bounds.end).toISOString() } : {};
  const meals = useMealHistory(backend, range, showMeals && !!bounds);
  const { refetch } = meals;
  useFocusEffect(useCallback(() => {
    setNow(new Date());
    if (showMeals && backend) void refetch({ cancelRefetch: false });
  }, [showMeals, backend, refetch]));
  useEffect(() => {
    const refreshClock = () => setNow(new Date());
    const timer = setInterval(refreshClock, 60_000);
    const subscription = AppState.addEventListener("change", state => { if (state === "active") refreshClock(); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []);
  const records = useMemo(() => reviewRecords(glucose.measurements, meals.data?.pages.flatMap(page => page.items) ?? []), [glucose.measurements, meals.data]);
  const groups = getHistoryGroups(records, filters.category, filters.dateFilter, now);
  const oldestGlucose = glucose.measurements.reduce((oldest, row) => Math.min(oldest, Date.parse(row.measuredAt)), Infinity);
  const moreGlucose = showGlucose && glucose.hasMoreHistory && !!bounds && oldestGlucose >= bounds.start;
  const moreMeals = showMeals && !!backend && !!meals.hasNextPage;
  const loading = (showMeals && !!backend && meals.isLoading) || (showGlucose && glucose.historyLoading);
  const loadingMore = (showMeals && meals.isFetchingNextPage) || (showGlucose && glucose.historyLoadingMore);
  return {
    filters, groups, loading, loadingMore, hasMore: moreMeals || moreGlucose,
    mealError: showMeals && !!backend && !!meals.error,
    glucoseError: showGlucose && !!glucose.historyError,
    retryMeals: () => refetch({ cancelRefetch: false }), retryGlucose: glucose.refreshHistory,
    loadMore: async () => {
      if (loadingMore) return;
      await Promise.all([
        ...(moreMeals ? [meals.fetchNextPage({ cancelRefetch: false })] : []),
        ...(moreGlucose ? [glucose.loadMoreHistory()] : [])
      ]);
    }
  };
}
