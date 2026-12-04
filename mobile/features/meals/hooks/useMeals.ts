import { useLayoutEffect, useMemo } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createAppMealBackendLease, type MealBackendOptions } from "../services/mealService";
import type { FoodSearch, MealDataService, MealRange } from "../services/mealService.types";
import type { MealChanges, MealDraft, NutritionDisplayChoices, NutritionDisplayPreferences, Symptom } from "../types";
import { foodLocale, localizeFood } from "../services/foodLanguage";

export interface MealBackend { accountId: string; service: MealDataService }
export function useMealBackend(accountId: string | undefined, options: MealBackendOptions | undefined): MealBackend | undefined {
  const baseUrl = options?.baseUrl;
  const getAccessToken = options?.getAccessToken;
  const refreshAccessToken = options?.refreshAccessToken;
  const fetchImpl = options?.fetchImpl;
  const timeoutMs = options?.timeoutMs;
  const lease = useMemo(() => accountId
    ? createAppMealBackendLease(accountId, baseUrl && getAccessToken ? { baseUrl, getAccessToken, refreshAccessToken, fetchImpl, timeoutMs } : undefined) : undefined,
    [accountId, baseUrl, getAccessToken, refreshAccessToken, fetchImpl, timeoutMs]);
  useLayoutEffect(() => {
    lease?.activate();
    return () => lease?.deactivate();
  }, [lease]);
  return useMemo(() => accountId && lease ? { accountId, service: lease.service } : undefined, [accountId, lease]);
}
export const mealKeys = { root: (id: string) => ["meal-data", id] as const };
const root = (backend: MealBackend | undefined) => mealKeys.root(backend?.accountId ?? "signed-out");
function required(backend: MealBackend | undefined): MealBackend {
  if (!backend) throw new Error("Authenticated meal backend required.");
  return backend;
}
async function invalidateMeals(client: ReturnType<typeof useQueryClient>, backend: MealBackend | undefined) {
  await Promise.all([
    client.invalidateQueries({ queryKey: root(backend) }),
    client.invalidateQueries({ queryKey: ["today", backend?.accountId] })
  ]);
}
export function useFoodSearch(backend: MealBackend | undefined, filters: Omit<FoodSearch, "cursor">) {
  const query = { ...filters, locale: foodLocale(filters.locale) };
  return useInfiniteQuery({ queryKey: [...root(backend), "foods", query], enabled: !!backend && query.q.trim().length >= 2,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => required(backend).service.searchFoods({ ...query, cursor: pageParam }, { signal }),
    select: data => ({ ...data, pages: data.pages.map(page => ({ ...page, items: page.items.map(food => localizeFood(food, query.locale)) })) }),
    getNextPageParam: page => page.nextCursor ?? undefined, retry: false });
}
export function useMealHistory(backend: MealBackend | undefined, range: Omit<MealRange, "cursor"> = {}, enabled = true) {
  return useInfiniteQuery({ queryKey: [...root(backend), "history", range], enabled: !!backend && enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => required(backend).service.listMeals({ ...range, cursor: pageParam }, { signal }),
    getNextPageParam: page => page.nextCursor ?? undefined, retry: false });
}
export function useSavedMeal(backend: MealBackend | undefined, mealId: string | undefined) {
  return useQuery({ queryKey: [...root(backend), "meal", mealId], enabled: !!backend && !!mealId,
    queryFn: ({ signal }) => required(backend).service.getMeal(mealId!, { signal }), retry: false });
}
export function useMealPreview(backend: MealBackend | undefined, draft: MealDraft | undefined) {
  return useQuery({ queryKey: [...root(backend), "preview", draft], enabled: !!backend && !!draft,
    queryFn: ({ signal }) => required(backend).service.preview(draft!, { signal }), retry: false, gcTime: 0 });
}
export function useMealSymptoms(backend: MealBackend | undefined) {
  return useQuery({ queryKey: [...root(backend), "symptoms"], enabled: !!backend,
    queryFn: ({ signal }) => required(backend).service.listSymptoms(false, { signal }), retry: false });
}
export function useCreateMealSymptom(backend: MealBackend | undefined) {
  const client = useQueryClient();
  const queryKey = [...root(backend), "symptoms"];
  return useMutation({
    mutationFn: (name: string) => required(backend).service.createSymptom(name),
    onSuccess: async symptom => {
      await client.cancelQueries({ queryKey, exact: true });
      client.setQueryData<Symptom[]>(queryKey, current =>
        [...(current ?? []).filter(option => option.code !== symptom.code), symptom]);
      void client.invalidateQueries({ queryKey, exact: true });
    },
  });
}
export function useNutritionDisplayPreferences(backend: MealBackend | undefined) {
  return useQuery({ queryKey: [...root(backend), "preferences"], enabled: !!backend,
    queryFn: ({ signal }) => required(backend).service.getDisplayPreferences({ signal }), retry: false });
}
/** Callers retain one key for one confirmed payload, including uncertain-save retries. */
export function useSaveMeal(backend: MealBackend | undefined) {
  const client = useQueryClient();
  return useMutation({ mutationKey: [...root(backend), "save"], retry: false,
    mutationFn: ({ draft, idempotencyKey }: { draft: MealDraft; idempotencyKey: string }) => required(backend).service.save(draft, idempotencyKey),
    onSuccess: () => invalidateMeals(client, backend) });
}
export function useUpdateMeal(backend: MealBackend | undefined) {
  const client = useQueryClient();
  return useMutation({ mutationKey: [...root(backend), "update"], retry: false,
    mutationFn: ({ mealId, changes, revision }: { mealId: string; changes: MealChanges; revision: number }) => required(backend).service.updateMeal(mealId, changes, revision),
    onSuccess: () => invalidateMeals(client, backend) });
}
export function useCopyMeal(backend: MealBackend | undefined) {
  const client = useQueryClient();
  return useMutation({ mutationKey: [...root(backend), "copy"], retry: false,
    mutationFn: ({ mealId, changes, revision, idempotencyKey }: { mealId: string; changes: MealChanges; revision: number; idempotencyKey: string }) => required(backend).service.copyMeal(mealId, changes, revision, idempotencyKey),
    onSuccess: () => invalidateMeals(client, backend) });
}
export function useDeleteMeal(backend: MealBackend | undefined) {
  const client = useQueryClient();
  return useMutation({ mutationKey: [...root(backend), "delete"], retry: false,
    mutationFn: ({ mealId, revision }: { mealId: string; revision: number }) => required(backend).service.deleteMeal(mealId, revision),
    onSuccess: () => invalidateMeals(client, backend) });
}
export function useUpdateNutritionPreferences(backend: MealBackend | undefined) {
  const client = useQueryClient();
  const key = [...root(backend), "preferences"];
  return useMutation({ mutationKey: [...root(backend), "preferences-update"], retry: false,
    mutationFn: ({ choices, revision }: { choices: NutritionDisplayChoices; revision: number }) => required(backend).service.updateDisplayPreferences(choices, revision),
    onMutate: async ({ choices }) => {
      await client.cancelQueries({ queryKey: key, exact: true });
      const previous = client.getQueryData<NutritionDisplayPreferences>(key);
      if (previous) client.setQueryData(key, { ...previous, ...choices });
      return { previous };
    },
    onSuccess: saved => { client.setQueryData(key, saved); },
    onError: (error, _input, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
      if ("status" in error && error.status === 412) void client.invalidateQueries({ queryKey: key, exact: true });
    } });
}

export function useCustomFoods(backend: MealBackend | undefined) {
  return useInfiniteQuery({ queryKey: [...root(backend), "custom-foods"], enabled: !!backend,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => required(backend).service.listCustomFoods({ cursor: pageParam }, { signal }),
    getNextPageParam: page => page.nextCursor ?? undefined, retry: false });
}
export function useMealRevisions(backend: MealBackend | undefined, mealId: string | undefined) {
  return useInfiniteQuery({ queryKey: [...root(backend), "revisions", mealId], enabled: !!backend && !!mealId,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => required(backend).service.listRevisions(mealId!, { cursor: pageParam }, { signal }),
    getNextPageParam: page => page.nextCursor ?? undefined, retry: false });
}
