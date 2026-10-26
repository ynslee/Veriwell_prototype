import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { defaultTimeFormat, type TimeFormat } from "../utils/time";

export const timePreferenceKey = "veriwell.time-format";
interface TimePreferences {
  timeFormat: TimeFormat;
  setTimeFormat: (value: TimeFormat) => void;
  error: string | null;
}
export const TimePreferencesContext = createContext<TimePreferences>({ timeFormat: defaultTimeFormat, setTimeFormat: () => {}, error: null });

/** A device display preference; measurements and schedules keep their storage formats. */
export function TimePreferencesProvider({ children }: { children: ReactNode }) {
  const [timeFormat, setFormat] = useState<TimeFormat>(defaultTimeFormat);
  const [error, setError] = useState<string | null>(null);
  const revision = useRef(0);
  const writes = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    const initialRevision = revision.current;
    void AsyncStorage.getItem(timePreferenceKey).then((saved) => {
      if (active && revision.current === initialRevision && (saved === "12h" || saved === "24h")) setFormat(saved);
    }).catch(() => {
      if (active && revision.current === initialRevision) setError("Could not load the time format. Choose a format to save it again.");
    });
    return () => { active = false; };
  }, []);
  const setTimeFormat = useCallback((value: TimeFormat) => {
    const currentRevision = ++revision.current;
    setFormat(value);
    setError(null);
    // Serialize rapid changes so an older write cannot overwrite the latest choice.
    writes.current = writes.current.then(() => AsyncStorage.setItem(timePreferenceKey, value)).then(() => {
      if (revision.current === currentRevision) setError(null);
    }).catch(() => {
      if (revision.current === currentRevision) setError("Time format changed, but could not be saved. Tap the format again to retry.");
    });
  }, []);
  const value = useMemo(() => ({ timeFormat, setTimeFormat, error }), [timeFormat, setTimeFormat, error]);
  return <TimePreferencesContext.Provider value={value}>{children}</TimePreferencesContext.Provider>;
}
