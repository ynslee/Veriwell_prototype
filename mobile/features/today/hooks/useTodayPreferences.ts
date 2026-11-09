import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { todayKeys, useTodayBackend } from "./useTodayBackend";

export function useTodayPreferences() {
  const backend = useTodayBackend();
  const client = useQueryClient();
  const key = [...todayKeys.root(backend?.accountId ?? "signed-out"), "preferences"];
  const query = useQuery({ queryKey: key, enabled: !!backend, retry: false, queryFn: ({ signal }) => backend!.service.getPreferences(signal) });
  const update = useMutation({ retry: false,
    mutationFn: (grams: string | null) => backend!.service.setCarbohydrateLimit(grams),
    onSuccess: async data => { client.setQueryData(key, data); await client.invalidateQueries({ queryKey: todayKeys.root(backend!.accountId) }); }
  });
  return { enabled: !!backend, query, update };
}
