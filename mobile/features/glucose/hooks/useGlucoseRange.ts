import { useCallback, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useAuth } from "../../auth";
import { appConfig } from "../../../constants/appConfig";
import { createGlucoseRangeLease, type GlucoseRange } from "../services/glucoseRange";

/** Complete authenticated range data, independent of the visible history page. */
export function useGlucoseRange(range: GlucoseRange | undefined) {
  const { profile, status, getAccessToken, refreshAccessToken } = useAuth();
  const accountId = status === "authenticated" ? profile?.id : undefined;
  const baseUrl = appConfig.useMocks ? undefined : appConfig.apiBaseUrl;
  const lease = useMemo(() => accountId && baseUrl ? createGlucoseRangeLease({ baseUrl, getAccessToken, refreshAccessToken }) : undefined, [accountId, baseUrl, getAccessToken, refreshAccessToken]);
  useEffect(() => { lease?.activate(); return () => lease?.deactivate(); }, [lease]);
  const client = useQueryClient();
  const from = range?.from, to = range?.to;
  const query = useQuery({
    queryKey: ["glucose", accountId ?? "signed-out", "range", from, to],
    enabled: !!lease && !!from && !!to, retry: false, gcTime: 0,
    queryFn: ({ signal }) => lease!.service.read({ from: from!, to: to! }, signal)
  });
  useFocusEffect(useCallback(() => {
    if (lease && from && to) void client.invalidateQueries({ queryKey: ["glucose", accountId, "range", from, to] }, { cancelRefetch: false });
  }, [lease, from, to, client, accountId]));
  return { ...query, connected: !!lease };
}
