import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";

/** Unmount the form on screen blur so typed data cannot survive leaving the flow. */
export function useMealScreenActive() {
  const [active, setActive] = useState(false);
  useFocusEffect(useCallback(() => {
    setActive(true);
    return () => setActive(false);
  }, []));
  return active;
}
