import { useState, type PropsWithChildren } from "react";
import { QueryClient } from "@tanstack/react-query";
import { act } from "react-test-renderer";
import { AppQueryProvider } from "../../../providers/AppQueryProvider";

export { resetMockMeals } from "../api/mockMeals";

export function MealTestProvider({ children }: PropsWithChildren) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, networkMode: "always" }, mutations: { retry: false, gcTime: Infinity, networkMode: "always" } } }));
  return <AppQueryProvider client={client}>{children}</AppQueryProvider>;
}
/** Let React Query's batched notifications commit before inspecting the UI. */
export async function settleMeals() { await act(async () => { await new Promise(resolve => setTimeout(resolve, 275)); }); await act(async () => { await new Promise(resolve => setTimeout(resolve, 25)); }); }
