import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type PropsWithChildren
} from "react";
import { ActivityIndicator, View } from "react-native";

import type {
  GlucoseMeasurement, GlucoseRecommendation, GlucoseSettings, GlucoseTarget, GlucoseUnit
} from "../types";
import {
  createGlucoseSettingsRepository, createInitialGlucoseSettings,
  demoGlucoseRecommendation, isValidGlucoseTarget,
  type GlucoseSettingsBackend, type SettingsSyncStatus
} from "../services/glucoseSettings";
import { getInitialGlucoseMeasurements, sortMeasurements } from "../services/glucose";

type NewGlucoseMeasurement = Omit<GlucoseMeasurement, "id">;
type GlucoseMeasurementChanges = Partial<NewGlucoseMeasurement>;

interface GlucoseState {
  measurements: GlucoseMeasurement[];
  latestMeasurement: GlucoseMeasurement | null;
  addMeasurement: (measurement: NewGlucoseMeasurement) => GlucoseMeasurement;
  updateMeasurement: (id: string, changes: GlucoseMeasurementChanges) => void;
  deleteMeasurement: (id: string) => void;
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
  recommendation?: GlucoseRecommendation;
  saveSettingsToBackend?: GlucoseSettingsBackend;
}

const GlucoseContext = createContext<GlucoseState | null>(null);

export function GlucoseProvider({
  children,
  recommendation = demoGlucoseRecommendation,
  saveSettingsToBackend
}: GlucoseProviderProps) {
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
  const [measurements, setMeasurements] = useState<GlucoseMeasurement[]>(() =>
    getInitialGlucoseMeasurements()
  );
  const addMeasurement = useCallback((measurement: NewGlucoseMeasurement) => {
    const nextMeasurement = {
      id: `glucose-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ...measurement
    };
    setMeasurements((current) => sortMeasurements([nextMeasurement, ...current]));
    return nextMeasurement;
  }, []);
  const updateMeasurement = useCallback((id: string, changes: GlucoseMeasurementChanges) => {
    setMeasurements((current) =>
      sortMeasurements(
        current.map((measurement) =>
          measurement.id === id ? { ...measurement, ...changes } : measurement
        )
      )
    );
  }, []);
  const deleteMeasurement = useCallback((id: string) => {
    setMeasurements((current) => current.filter((measurement) => measurement.id !== id));
  }, []);

  const value = useMemo<GlucoseState>(() => ({
    measurements,
    latestMeasurement: measurements[0] ?? null,
    addMeasurement,
    updateMeasurement,
    deleteMeasurement,
    preferredUnit: settings.preferredUnit,
    setPreferredUnit,
    target: settings.target,
    targetSource: settings.targetSource,
    recommendation, saveTarget, preferenceError, syncStatus, retrySettingsSync
  }), [
    measurements,
    addMeasurement,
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
