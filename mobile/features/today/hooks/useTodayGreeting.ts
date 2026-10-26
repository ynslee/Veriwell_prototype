import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { useAuth } from "../../auth/hooks/AuthProvider";
import { getTodayGreeting } from "../services/todayGreeting";

const MINUTE_MS = 60_000;

export function useTodayGreeting(): string {
  const { profile } = useAuth();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      setNow(new Date());
      // Align with the clock so noon and evening change on the minute.
      timer = setTimeout(refresh, MINUTE_MS - Date.now() % MINUTE_MS);
    };

    refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return getTodayGreeting(profile?.displayName, now);
}
