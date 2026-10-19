import { useState, type ComponentProps } from "react";
import { QueryClient } from "@tanstack/react-query";
import { AppQueryProvider } from "../providers/AppQueryProvider";
import { GlucoseProvider } from "../features/glucose/hooks/GlucoseProvider";
import { glucoseTestMeasurements } from "./glucoseFixtures";

export function GlucoseTestProvider({ client: suppliedClient, ...props }: ComponentProps<typeof GlucoseProvider> & { client?: QueryClient }) {
  const [client] = useState(() => suppliedClient ?? new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity, networkMode: "always" }
    }
  }));
  return <AppQueryProvider client={client}><GlucoseProvider initialMeasurements={glucoseTestMeasurements} {...props} /></AppQueryProvider>;
}
