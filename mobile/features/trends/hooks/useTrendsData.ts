import { useState } from "react";
import { appConfig } from "../../../constants/appConfig";
import { useGlucoseRange } from "../../glucose";
import { getTrendsDemoMeasurements } from "../services/trends";
import { getPreviousTrendsBounds } from "../services/trendsComparison";
import type { TrendsBounds } from "../types";

export function useTrendsData(bounds: TrendsBounds | null) {
  const [demo] = useState(() => appConfig.useMocks ? getTrendsDemoMeasurements() : []);
  const query = useGlucoseRange(bounds && !appConfig.useMocks ? {
    from: new Date(getPreviousTrendsBounds(bounds).start).toISOString(),
    to: new Date(bounds.end).toISOString()
  } : undefined);
  return appConfig.useMocks
    ? { measurements: demo, isDemo: true, connected: true, loading: false, refreshing: false, error: null, retry: query.refetch }
    : { measurements: query.data ?? [], isDemo: false, connected: query.connected, loading: query.connected && query.isPending, refreshing: query.isFetching, error: query.error, retry: query.refetch };
}
