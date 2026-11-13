import { useEffect, useState } from "react";

/** Wait for a pause in typing before catalogue searches and nutrition previews. */
export function useMealDebounce<T>(value: T) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 250);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}
