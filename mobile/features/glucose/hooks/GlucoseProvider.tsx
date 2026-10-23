import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type PropsWithChildren
} from "react";
import { ActivityIndicator, View } from "react-native";
import { useGlucoseHistory } from "./useGlucoseHistory";
import type { GlucoseRemoteBackend } from "../services/glucoseHistory";

import type {
  GlucoseTag, GlucoseTagOption, GlucoseTrendRequest, GlucoseTrendSuggestion, NewGlucoseMeasurement, GlucoseMeasurementChanges, GlucoseMeasurement, GlucoseRecommendation, GlucoseSettings, GlucoseTarget, GlucoseUnit
} from "../types";
import {
  createGlucoseSettingsRepository, createInitialGlucoseSettings,
  demoGlucoseRecommendation, isValidGlucoseTarget,
  type GlucoseSettingsBackend, type SettingsSyncStatus
} from "../services/glucoseSettings";
import { createGlucoseMeasurement, editGlucoseMeasurement, sortMeasurements } from "../services/glucose";

import { requestGlucoseTrend, type GlucoseTrendBackend } from "../services/glucoseTrend";

import { deleteLocalGlucoseTag, getGlucoseTagCatalog, getGlucoseTagOptions, mergeLocalGlucoseTags, renameLocalGlucoseTag, resolveGlucoseTagNames, validateGlucoseTagName } from "../services/glucoseTags";

const createLocalTagId = () => `local-tag-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
interface LocalGlucoseRecords {
  measurements: GlucoseMeasurement[];
  tags: GlucoseTag[];
}

interface GlucoseState {
  isRemote: boolean;
  historyLoading: boolean;
  historyFetching: boolean;
  historyError: string | null;
  hasMoreHistory: boolean;
  historyLoadingMore: boolean;
  loadMoreHistory: () => Promise<void>;
  refreshHistory: () => Promise<void>;
  measurements: GlucoseMeasurement[];
  tags: GlucoseTagOption[];
  tagsLoading: boolean;
  tagsError: string | null;
  refreshTags: () => Promise<void>;
  createTag: (name: string) => GlucoseTag;
  renameTag: (id: string, name: string) => GlucoseTag;
  deleteTag: (id: string) => void;
  trendBackendConnected: boolean;
  suggestTrend: (request: GlucoseTrendRequest) => Promise<GlucoseTrendSuggestion | null>;
  latestMeasurement: GlucoseMeasurement | null;
  addMeasurement: (measurement: NewGlucoseMeasurement) => GlucoseMeasurement;
  submitMeasurement: (measurement: NewGlucoseMeasurement) => Promise<GlucoseMeasurement>;
  updateMeasurement: (id: string, changes: GlucoseMeasurementChanges) => void | Promise<void>;
  deleteMeasurement: (id: string) => void | Promise<void>;
  preferredUnit: GlucoseUnit;
  setPreferredUnit: (unit: GlucoseUnit) => void;
  target: GlucoseTarget;
  targetSource: GlucoseSettings["targetSource"];
  recommendation: GlucoseRecommendation;
  saveTarget: (target: GlucoseTarget, source: GlucoseSettings["targetSource"], unit?: GlucoseUnit) => Promise<void>;
  preferenceError: string | null;
  syncStatus: SettingsSyncStatus;
  retrySettingsSync: () => Promise<void>;
}

interface GlucoseProviderProps extends PropsWithChildren {
  initialMeasurements?: GlucoseMeasurement[];
  remote?: GlucoseRemoteBackend;
  recommendation?: GlucoseRecommendation;
  saveSettingsToBackend?: GlucoseSettingsBackend;
  suggestTrendFromBackend?: GlucoseTrendBackend;
  submitGlucoseEntry?: (measurement: NewGlucoseMeasurement) => Promise<GlucoseMeasurement>;
}

const GlucoseContext = createContext<GlucoseState | null>(null);

export function GlucoseProvider({
  children,
  initialMeasurements = [],
  remote,
  recommendation = demoGlucoseRecommendation,
  saveSettingsToBackend,
  suggestTrendFromBackend,
  submitGlucoseEntry
}: GlucoseProviderProps) {
  const { query: historyQuery, tagsQuery, measurements: serverMeasurements, submit: submitRemote, update: updateRemote, remove: removeRemote } = useGlucoseHistory(remote);
  const { data: serverTags, isPending: tagsLoading, error: tagsError, refetch: refetchTags } = tagsQuery;
  const refreshTags = useCallback(async () => { if (remote) await refetchTags(); }, [remote, refetchTags]);
  const {
    isLoading: historyLoading, isFetching: historyFetching, error: historyError,
    hasNextPage: hasMoreHistory, isFetchingNextPage: historyLoadingMore,
    fetchNextPage, refetch
  } = historyQuery;
  const repository = useMemo(
    () => createGlucoseSettingsRepository(saveSettingsToBackend),
    [saveSettingsToBackend]
  );
  const [settings, setSettings] = useState(() => createInitialGlucoseSettings(recommendation));
  const currentSettings = useRef(settings);
  const lastSavedSettings = useRef(settings);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [preferenceError, setPreferenceError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SettingsSyncStatus>("local-only");
  const pendingSave = useRef<Promise<void>>(Promise.resolve());
  const revision = useRef(0);

  useEffect(() => {
    let active = true;
    repository.load(createInitialGlucoseSettings(recommendation))
      .then(async (loaded) => {
        if (!active) return;
        currentSettings.current = loaded;
        lastSavedSettings.current = loaded;
        setSettings(loaded);
        setPreferencesLoaded(true);
        if (saveSettingsToBackend && loaded.updatedAt !== null) {
          // Replay the latest local snapshot when reconnecting/restarting.
          setSyncStatus("pending");
          const syncRevision = revision.current;
          const operation = pendingSave.current.then(async () => {
            const status = await repository.save(loaded);
            if (active && syncRevision === revision.current) setSyncStatus(status);
          });
          pendingSave.current = operation.catch(() => undefined);
          await operation;
        }
      })
      .catch(() => {
        if (active) setPreferenceError("Could not load glucose settings. Review your target and save again.");
      })
      .finally(() => {
        if (active) setPreferencesLoaded(true);
      });
    return () => { active = false; };
  }, [repository, recommendation, saveSettingsToBackend]);

  const persistSettings = useCallback((next: GlucoseSettings) => {
    const saveRevision = ++revision.current;
    currentSettings.current = next;
    setSettings(next);
    setPreferenceError(null);
    setSyncStatus("pending");
    const operation = pendingSave.current.then(async () => {
      try {
        const status = await repository.save(next);
        lastSavedSettings.current = next;
        if (saveRevision === revision.current) setSyncStatus(status);
      } catch {
        if (saveRevision === revision.current) {
          currentSettings.current = lastSavedSettings.current;
          setSettings(lastSavedSettings.current);
          setSyncStatus("local-only");
          setPreferenceError("Could not save glucose settings on this device. Please try again.");
        }
        throw new Error("Could not save glucose settings on this device. Please try again.");
      }
    });
    // A failed write must not block later saves.
    pendingSave.current = operation.catch(() => undefined);
    return operation;
  }, [repository]);

  const setPreferredUnit = useCallback((preferredUnit: GlucoseUnit) => {
    void persistSettings({
      ...currentSettings.current, preferredUnit, updatedAt: new Date().toISOString()
    }).catch(() => undefined);
  }, [persistSettings]);

  const saveTarget = useCallback((target: GlucoseTarget, targetSource: GlucoseSettings["targetSource"], unit?: GlucoseUnit) => {
    if (!isValidGlucoseTarget(target)) return Promise.reject(new Error("Enter positive targets with the lower value below the upper value."));
    return persistSettings({
      ...currentSettings.current,
      target: { ...target }, targetSource,
      preferredUnit: unit ?? currentSettings.current.preferredUnit,
      recommendationId: targetSource === "recommended" ? recommendation.id : currentSettings.current.recommendationId,
      updatedAt: new Date().toISOString()
    });
  }, [persistSettings, recommendation.id]);

  const retrySettingsSync = useCallback(
    () => persistSettings(currentSettings.current), [persistSettings]
  );
  const [records, setRecords] = useState<LocalGlucoseRecords>(() => {
    const measurements = remote ? [] : sortMeasurements(initialMeasurements);
    return {
      measurements,
      tags: getGlucoseTagCatalog(measurements, []).map((name, index) => ({ id: `local-tag-${index}`, name }))
    };
  });
  const currentRecords = useRef(records);
  const commitRecords = useCallback((next: LocalGlucoseRecords) => {
    currentRecords.current = next;
    setRecords(next);
  }, []);
  const measurements = remote ? serverMeasurements : records.measurements;
  const tags = useMemo(() => remote ? serverTags ?? [] : getGlucoseTagOptions(records.tags, measurements), [remote, serverTags, records.tags, measurements]);
  const addMeasurement = useCallback((measurement: NewGlucoseMeasurement) => {
    if (remote) throw new Error("Use submission to save a server-owned reading.");
    const created = createGlucoseMeasurement(measurement, `glucose-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    const current = currentRecords.current;
    const nextTags = mergeLocalGlucoseTags(current.tags, created.tags ?? [], createLocalTagId);
    const nextMeasurement = { ...created, tags: created.tags ? resolveGlucoseTagNames(nextTags, created.tags) : undefined };
    commitRecords({ tags: nextTags, measurements: sortMeasurements([nextMeasurement, ...current.measurements]) });
    return nextMeasurement;
  }, [commitRecords, remote]);
  const submitMeasurement = useCallback(async (measurement: NewGlucoseMeasurement) => {
    if (remote) return submitRemote(measurement);
    if (!submitGlucoseEntry) return addMeasurement(measurement);
    const created = await submitGlucoseEntry(measurement);
    const current = currentRecords.current;
    const nextTags = mergeLocalGlucoseTags(current.tags, created.tags ?? [], createLocalTagId);
    const nextMeasurement = { ...created, tags: created.tags ? resolveGlucoseTagNames(nextTags, created.tags) : undefined };
    commitRecords({ tags: nextTags, measurements: sortMeasurements([nextMeasurement, ...current.measurements]) });
    return nextMeasurement;
  }, [addMeasurement, commitRecords, submitGlucoseEntry, remote, submitRemote]);
  const updateMeasurement = useCallback((id: string, changes: GlucoseMeasurementChanges) => {
    if (remote) {
      const measurement = serverMeasurements.find(item => item.id === id);
      if (!measurement) throw new Error("This reading is no longer available. Refresh history and try again.");
      return updateRemote(measurement, changes).then(() => undefined);
    }
    const current = currentRecords.current;
    const original = current.measurements.find((measurement) => measurement.id === id);
    if (!original) throw new Error("This reading is no longer available.");
    const updated = editGlucoseMeasurement(original, changes);
    const nextTags = mergeLocalGlucoseTags(current.tags, updated.tags ?? [], createLocalTagId);
    const nextMeasurement = { ...updated, tags: updated.tags ? resolveGlucoseTagNames(nextTags, updated.tags) : undefined };
    commitRecords({ tags: nextTags, measurements: sortMeasurements(current.measurements.map((measurement) => measurement.id === id ? nextMeasurement : measurement)) });
  }, [commitRecords, remote, serverMeasurements, updateRemote]);
  const deleteMeasurement = useCallback((id: string) => {
    if (remote) {
      const measurement = serverMeasurements.find(item => item.id === id);
      if (!measurement) throw new Error("This reading is no longer available. Refresh history and try again.");
      return removeRemote(measurement);
    }
    const current = currentRecords.current;
    commitRecords({ ...current, measurements: current.measurements.filter((measurement) => measurement.id !== id) });
  }, [commitRecords, remote, serverMeasurements, removeRemote]);
  const createTag = useCallback((name: string) => {
    const current = currentRecords.current;
    const tag = { id: createLocalTagId(), name: validateGlucoseTagName(name, current.tags) };
    commitRecords({ ...current, tags: [...current.tags, tag] });
    return tag;
  }, [commitRecords]);
  const renameTag = useCallback((id: string, name: string) => {
    if (remote) throw new Error("Renaming server tags is not connected yet.");
    const current = currentRecords.current;
    const renamed = renameLocalGlucoseTag(current.tags, current.measurements, id, name);
    commitRecords({ tags: renamed.tags, measurements: renamed.measurements });
    return renamed.tag;
  }, [commitRecords, remote]);
  const deleteTag = useCallback((id: string) => {
    if (remote) throw new Error("Archiving server tags is not connected yet.");
    const current = currentRecords.current;
    commitRecords({ ...current, tags: deleteLocalGlucoseTag(current.tags, current.measurements, id) });
  }, [commitRecords, remote]);

  const suggestTrend = useCallback((request: GlucoseTrendRequest) =>
    requestGlucoseTrend(suggestTrendFromBackend, request), [suggestTrendFromBackend]);

  const value = useMemo<GlucoseState>(() => ({
    isRemote: Boolean(remote),
    historyLoading: Boolean(remote) && historyLoading,
    historyFetching: Boolean(remote) && historyFetching,
    historyError: remote && historyError ? historyError.message : null,
    hasMoreHistory: Boolean(remote) && hasMoreHistory,
    historyLoadingMore: Boolean(remote) && historyLoadingMore,
    loadMoreHistory: async () => { if (remote) await fetchNextPage(); },
    refreshHistory: async () => { if (remote) await refetch(); },
    measurements, tags, createTag, renameTag, deleteTag,
    tagsLoading: Boolean(remote) && tagsLoading,
    tagsError: remote && tagsError ? tagsError.message : null,
    refreshTags,
    trendBackendConnected: Boolean(suggestTrendFromBackend),
    suggestTrend,
    latestMeasurement: measurements[0] ?? null,
    addMeasurement,
    submitMeasurement,
    updateMeasurement,
    deleteMeasurement,
    preferredUnit: settings.preferredUnit,
    setPreferredUnit,
    target: settings.target,
    targetSource: settings.targetSource,
    recommendation, saveTarget, preferenceError, syncStatus, retrySettingsSync
  }), [
    remote, historyLoading, historyFetching, historyError,
    hasMoreHistory, historyLoadingMore, fetchNextPage, refetch,
    measurements, tags, tagsLoading, tagsError, refreshTags, createTag, renameTag, deleteTag,
    suggestTrendFromBackend,
    suggestTrend,
    addMeasurement,
    submitMeasurement,
    updateMeasurement,
    deleteMeasurement,
    settings,
    setPreferredUnit,
    recommendation,
    saveTarget,
    preferenceError,
    syncStatus,
    retrySettingsSync
  ]);

  if (!preferencesLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <ActivityIndicator accessibilityLabel="Loading glucose preferences" />
      </View>
    );
  }
  return <GlucoseContext.Provider value={value}>{children}</GlucoseContext.Provider>;
}

export function useGlucose() {
  const context = useContext(GlucoseContext);
  if (!context) throw new Error("useGlucose must be used within GlucoseProvider");
  return context;
}
