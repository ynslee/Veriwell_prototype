import { appConfig } from "../../../constants/appConfig";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { GlucoseSettings } from "../types";

export const glucoseSettingsKey = "veriwell.glucose.settings.v1";
const legacyUnitKey = "veriwell.glucose.preferredUnit.v1";

export type GlucoseSettingsBackend = (settings: GlucoseSettings) => Promise<void>;
export type SettingsSyncStatus = "local-only" | "pending" | "synced" | "sync-error";

export interface SettingsStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

export interface GlucoseSettingsApi {
  loadSavedSettings: () => Promise<string | null>;
  loadLegacyUnit: () => Promise<string | null>;
  save: (settings: GlucoseSettings) => Promise<SettingsSyncStatus>;
}

export function createGlucoseSettingsApi(
  storage: SettingsStorage,
  sendToBackend?: GlucoseSettingsBackend
): GlucoseSettingsApi {
  return {
    loadSavedSettings: () => storage.getItem(glucoseSettingsKey),
    loadLegacyUnit: () => storage.getItem(legacyUnitKey),
    async save(settings: GlucoseSettings): Promise<SettingsSyncStatus> {
      await storage.setItem(glucoseSettingsKey, JSON.stringify(settings));
      if (!sendToBackend) return "local-only";
      try {
        // Send a detached snapshot: a transport cannot mutate frontend state.
        await sendToBackend(JSON.parse(JSON.stringify(settings)) as GlucoseSettings);
        return "synced";
      } catch {
        return "sync-error";
      }
    }
  };
}

const mockSettings = new Map<string, string>();
const mockStorage: SettingsStorage = {
  getItem: async key => mockSettings.get(key) ?? null,
  setItem: async (key, value) => { mockSettings.set(key, value); }
};

export function getGlucoseSettingsApi(
  sendToBackend?: GlucoseSettingsBackend
): GlucoseSettingsApi {
  return appConfig.useMocks
    ? createGlucoseSettingsApi(mockStorage)
    : createGlucoseSettingsApi(AsyncStorage, sendToBackend);
}
