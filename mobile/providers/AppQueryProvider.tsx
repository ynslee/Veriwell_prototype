import { useEffect, useState, type PropsWithChildren } from "react";
import { AppState, Platform } from "react-native";
import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";

const QUERY_FRESHNESS_MS = 30_000;

export function createAppQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: QUERY_FRESHNESS_MS, networkMode: "always" },
      // A failed POST may already have committed. Never queue or replay it automatically.
      mutations: { retry: false, networkMode: "always" }
    }
  });
}

/** Mount one instance per account; health data stays in memory and is cleared on unmount. */
export function AppQueryProvider({ children, client: suppliedClient }: PropsWithChildren<{ client?: QueryClient }>) {
  const [client] = useState(() => suppliedClient ?? createAppQueryClient());
  useEffect(() => () => client.clear(), [client]);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const subscription = AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));
    return () => {
      subscription.remove();
      focusManager.setFocused(undefined);
    };
  }, []);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
