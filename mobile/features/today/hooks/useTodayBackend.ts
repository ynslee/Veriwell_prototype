import { useEffect, useMemo } from "react";
import { useAuth } from "../../auth";
import { appConfig } from "../../../constants/appConfig";
import { createAppTodayBackendLease } from "../services/todayService";

export function useTodayBackend() {
  const { profile, status, getAccessToken, refreshAccessToken } = useAuth();
  const accountId = status === "authenticated" ? profile?.id : undefined;
  const baseUrl = appConfig.useMocks ? "https://mock.invalid" : appConfig.apiBaseUrl;
  const lease = useMemo(() => accountId && baseUrl
    ? createAppTodayBackendLease({ baseUrl, getAccessToken, refreshAccessToken }, accountId) : undefined,
    [accountId, baseUrl, getAccessToken, refreshAccessToken]);
  useEffect(() => { lease?.activate(); return () => lease?.deactivate(); }, [lease]);
  return useMemo(() => lease && accountId ? { accountId, service: lease.service } : undefined, [accountId, lease]);
}
export const todayKeys = { root: (id: string) => ["today", id] as const };
