import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getTodayTimeZone, localDayKey } from "../services/todayClock";
import { localGlucoseLogs } from "../services/todayPresentation";
import { todayKeys, useTodayBackend } from "./useTodayBackend";

export function useTodayData(target: { low: number; high: number }, measurements: Parameters<typeof localGlucoseLogs>[0] = [], remoteGlucose = false) {
  const backend = useTodayBackend();
  const client = useQueryClient();
  const [clock, setClock] = useState(() => ({ now: new Date(), timeZone: getTodayTimeZone() }));
  useEffect(() => {
    const refresh = () => setClock({ now: new Date(), timeZone: getTodayTimeZone() });
    const timer = setInterval(refresh, 60_000);
    const subscription = AppState.addEventListener("change", state => { if (state === "active") { refresh(); if (backend) void client.invalidateQueries({ queryKey: todayKeys.root(backend.accountId) }, { cancelRefetch: false }); } });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [backend, client]);
  const day = localDayKey(clock.now, clock.timeZone);
  const query = useQuery({
    queryKey: [...todayKeys.root(backend?.accountId ?? "signed-out"), "summary", day, clock.timeZone, target.low, target.high],
    enabled: !!backend, retry: false, refetchInterval: 60_000,
    queryFn: ({ signal }) => backend!.service.getSummary({ timeZone: clock.timeZone, lowMgDl: target.low, highMgDl: target.high }, signal)
  });
  useFocusEffect(useCallback(() => {
    if (backend) void client.invalidateQueries({ queryKey: todayKeys.root(backend.accountId) }, { cancelRefetch: false });
  }, [backend, client]));
  const logs = useMemo(() => backend ? query.data?.recentLogs ?? []
    : remoteGlucose ? [] : localGlucoseLogs(measurements, clock.now, clock.timeZone),
    [backend, query.data, remoteGlucose, measurements, clock]);
  return { logs, data: query.data, isRemote: !!backend, loading: !!backend && query.isPending, refreshing: query.isFetching, error: backend ? query.error : null, refresh: () => backend ? query.refetch() : Promise.resolve(), now: clock.now, timeZone: clock.timeZone };
}
