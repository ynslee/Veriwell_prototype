import { useEffect, useMemo, useState } from "react";

import type { GlucoseMeasurement, GlucoseTrend, GlucoseTrendSuggestion } from "../types";
import { buildGlucoseTrendRequest } from "../services/glucoseTrend";
import { useGlucose } from "./GlucoseProvider";

type SuggestionState = {
  key: string;
  status: "loading" | "ready" | "empty" | "error";
  suggestion?: GlucoseTrendSuggestion;
};

export function useGlucoseTrendSuggestion(
  measurement: GlucoseMeasurement | undefined,
  value: number | null,
  unit: GlucoseMeasurement["unit"],
  measuredAt: string | null
) {
  const { suggestTrend, trendBackendConnected } = useGlucose();
  const measurementId = measurement?.id;
  const request = useMemo(() => measurementId && value !== null && measuredAt
    ? buildGlucoseTrendRequest(measurementId, { value, unit, measuredAt }) : null,
  [measurementId, value, unit, measuredAt]);
  const key = JSON.stringify(request);
  const [result, setResult] = useState<SuggestionState | null>(null);
  const [override, setOverride] = useState(() => ({
    enabled: measurement?.trendSource === "user" || (measurement?.trendSource === undefined && measurement?.trend !== undefined),
    trend: measurement?.trend
  }));

  useEffect(() => {
    if (!request || !trendBackendConnected) return;
    let active = true;
    void suggestTrend(request).then((suggestion) => {
      if (active) setResult({ key, status: suggestion?.trend ? "ready" : "empty", suggestion: suggestion ?? undefined });
    }).catch(() => {
      if (active) setResult({ key, status: "error" });
    });
    return () => { active = false; };
  }, [request, key, suggestTrend, trendBackendConnected]);

  const current = result?.key === key ? result : null;
  const unchanged = measurement?.value === value && measurement?.unit === unit && measurement?.measuredAt === measuredAt;
  const savedServerTrend = unchanged && measurement?.trendSource === "server" ? measurement.trend : undefined;
  const suggestion = current ? (current.status === "ready" ? current.suggestion?.trend ?? undefined : undefined) : savedServerTrend;
  const trend = override.enabled ? override.trend : suggestion;
  return {
    trend,
    trendSource: override.enabled ? "user" as const : trend ? "server" as const : undefined,
    status: !request ? "invalid" : !trendBackendConnected ? "unavailable" : current?.status ?? "loading",
    overridden: override.enabled,
    selectTrend: (selected: GlucoseTrend) => setOverride({ enabled: true, trend: trend === selected ? undefined : selected }),
    useServerTrend: () => setOverride({ enabled: false, trend: undefined })
  };
}
