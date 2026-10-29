import { useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { formatGlucoseChartTimes, getGlucoseChartMeasurements, getGlucoseChartTicks, glucoseChartWindowMs } from "../services/glucoseChart";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import type { GlucoseMeasurement } from "../types";
import { useGlucose } from "./GlucoseProvider";

export function useGlucoseChart(measurements: GlucoseMeasurement[]) {
  const { timeFormat, language } = useTimePreferences();
  const [now, setNow] = useState(Date.now);
  const lastRequestedPage = useRef("");
  const { hasMoreHistory, historyLoadingMore, historyFetching, historyError, loadMoreHistory } = useGlucose();
  const timeZone = Intl.DateTimeFormat(language).resolvedOptions().timeZone;
  const recent = useMemo(() => getGlucoseChartMeasurements(measurements, now), [measurements, now]);
  const timeLabels = useMemo(() => formatGlucoseChartTimes(recent, timeZone, timeFormat, language), [recent, timeFormat, timeZone, language]);
  const ticks = useMemo(() => getGlucoseChartTicks(now, timeFormat, timeZone, language), [now, timeFormat, timeZone, language]);

  useEffect(() => {
    // Move the axis each minute, and expire a reading at its exact window boundary.
    const expiry = recent[0] ? Date.parse(recent[0].measuredAt) + glucoseChartWindowMs : Infinity;
    const nextReading = measurements.map((item) => Date.parse(item.measuredAt)).filter((time) => time > now).sort((a, b) => a - b)[0] ?? Infinity;
    const wallNow = Date.now();
    const delay = Math.max(1, Math.min(60_000, expiry - wallNow, nextReading - wallNow));
    const timer = setTimeout(() => setNow(Date.now()), delay);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") setNow(Date.now());
    });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [now, recent, measurements]);

  useEffect(() => {
    if (historyError) { lastRequestedPage.current = ""; return; }
    if (!hasMoreHistory || historyLoadingMore || historyFetching) return;
    const oldest = Math.min(...measurements.map((item) => Date.parse(item.measuredAt)));
    // History is newest-first: load until the window is complete, not just the first 50 records.
    const boundary = `${measurements.length}:${oldest}`;
    if (oldest > now - glucoseChartWindowMs && lastRequestedPage.current !== boundary) {
      lastRequestedPage.current = boundary;
      void loadMoreHistory().catch(() => undefined);
    }
  }, [hasMoreHistory, historyLoadingMore, historyFetching, historyError, loadMoreHistory, measurements, now]);

  return { now, start: now - glucoseChartWindowMs, duration: glucoseChartWindowMs, measurements: recent, timeLabels, ticks };
}
