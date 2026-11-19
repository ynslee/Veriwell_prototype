import { useEffect } from "react";
import { useSegments } from "expo-router";
import { track } from "./index";
import { state } from "./state";

export function NavigationTelemetry() {
  const segments = useSegments();
  const route = "/" + segments.join("/");
  useEffect(() => {
    if (state.screen === route) return;
    state.screen = route;
    track("screen.view");
  }, [route]);
  return null;
}
