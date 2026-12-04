import { t } from "i18next";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import type { GlucoseHistoryPage, GlucoseRemoteBackend } from "../services/glucoseHistory";
import type { GlucoseMeasurement, GlucoseMeasurementChanges, GlucoseTagOption } from "../types";
import { sortMeasurements } from "../services/glucose";
import { sortGlucoseTagOptions } from "../services/glucoseTags";

async function refreshRanges(client: ReturnType<typeof useQueryClient>, accountId: string) {
  const filters = { queryKey: ["glucose", accountId, "range"] };
  // Restart an unfinished multi-page read so a completed write cannot be missed.
  await client.cancelQueries(filters);
  await client.invalidateQueries(filters);
}

export function useGlucoseHistory(remote?: GlucoseRemoteBackend) {
  const client = useQueryClient();
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const queryKey = ["glucose", remote?.accountId ?? "demo", "history"] as const;
  const tagsQuery = useQuery({
    queryKey: ["glucose", remote?.accountId ?? "demo", "tags"],
    enabled: Boolean(remote),
    queryFn: ({ signal }) => {
      if (!remote) throw new Error(t("glucose:errors.signInTags"));
      return remote.service.listTags(signal);
    },
    retry: false
  });
  const query = useInfiniteQuery({
    queryKey,
    enabled: Boolean(remote),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => {
      if (!remote) throw new Error(t("glucose:errors.signInHistory"));
      return remote.service.listPage(pageParam, signal);
    },
    getNextPageParam: page => page.nextCursor ?? undefined,
    retry: false
  });

  const createTag = useCallback(async (name: string) => {
    if (!remote) throw new Error(t("glucose:errors.signInTags"));
    const tag = await remote.service.createTag(name);
    if (!active.current) return tag;
    const key = ["glucose", remote.accountId, "tags"] as const;
    // Prevent an older catalog response from replacing the newly saved tag.
    await client.cancelQueries({ queryKey: key });
    if (!active.current) return tag;
    client.setQueryData<GlucoseTagOption[]>(key, old =>
      sortGlucoseTagOptions([...(old ?? []).filter(item => item.id !== tag.id), tag])
    );
    void client.invalidateQueries({ queryKey: key });
    return tag;
  }, [remote, client]);

  const submit = useCallback(async (measurement: Parameters<GlucoseRemoteBackend["service"]["submit"]>[0]) => {
    if (!remote) throw new Error(t("glucose:errors.signInSave"));
    const created = await remote.service.submit(measurement);
    if (!active.current) return created;
    const key = ["glucose", remote.accountId, "history"] as const;
    client.setQueryData<InfiniteData<GlucoseHistoryPage>>(key, old => {
      if (!old?.pages.length) return {
        pages: [{ measurements: [created], nextCursor: null }], pageParams: [undefined]
      };
      return {
        ...old,
        pages: old.pages.map((page, index) => ({
          ...page,
          measurements: index === 0
            ? sortMeasurements([created, ...page.measurements.filter(item => item.id !== created.id)])
            : page.measurements.filter(item => item.id !== created.id)
        }))
      };
    });
    // A history refresh failure must not turn a completed write into a failed save.
    void client.invalidateQueries({ queryKey: key });
    void client.invalidateQueries({ queryKey: ["glucose", remote.accountId, "tags"] });
    void refreshRanges(client, remote.accountId);
    return created;
  }, [remote, client]);

  const update = useCallback(async (measurement: GlucoseMeasurement, changes: GlucoseMeasurementChanges) => {
    if (!remote) throw new Error(t("glucose:errors.signInUpdate"));
    const updated = await remote.service.update(measurement, changes);
    if (!active.current) return updated;
    const key = ["glucose", remote.accountId, "history"] as const;
    client.setQueryData<InfiniteData<GlucoseHistoryPage>>(key, old => old && ({
      ...old,
      pages: old.pages.map(page => ({
        ...page,
        measurements: page.measurements.map(item => item.id === updated.id ? updated : item)
      }))
    }));
    void client.invalidateQueries({ queryKey: key });
    void client.invalidateQueries({ queryKey: ["glucose", remote.accountId, "tags"] });
    void refreshRanges(client, remote.accountId);
    return updated;
  }, [remote, client]);

  const remove = useCallback(async (measurement: GlucoseMeasurement) => {
    if (!remote) throw new Error(t("glucose:errors.signInDelete"));
    await remote.service.remove(measurement);
    if (!active.current) return;
    const key = ["glucose", remote.accountId, "history"] as const;
    client.setQueryData<InfiniteData<GlucoseHistoryPage>>(key, old => old && ({
      ...old,
      pages: old.pages.map(page => ({
        ...page,
        measurements: page.measurements.filter(item => item.id !== measurement.id)
      }))
    }));
    void client.invalidateQueries({ queryKey: key });
    void client.invalidateQueries({ queryKey: ["glucose", remote.accountId, "tags"] });
    void refreshRanges(client, remote.accountId);
  }, [remote, client]);

  const measurements = useMemo(() => {
    const unique = new Map<string, GlucoseMeasurement>();
    for (const page of query.data?.pages ?? []) {
      for (const measurement of page.measurements) unique.set(measurement.id, measurement);
    }
    return sortMeasurements([...unique.values()]);
  }, [query.data]);
  return { query, tagsQuery, measurements, createTag, submit, update, remove };
}
