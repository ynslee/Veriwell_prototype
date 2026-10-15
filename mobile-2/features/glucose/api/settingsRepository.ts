import type { GlucoseRecommendation, GlucoseSettings, GlucoseTarget } from "../../../types/glucose";

export const glucoseSettingsKey = "veriwell.glucose.settings.v1";
const legacyUnitKey = "veriwell.glucose.preferredUnit.v1";

// Default suggestion for the optional target editor in Care settings.
export const demoGlucoseRecommendation: GlucoseRecommendation = {
  id: "prototype-default-v1",
  target: { low: 70, high: 180, unit: "mg/dL" },
  isDemo: true
};

export type GlucoseSettingsBackend = (settings: GlucoseSettings) => Promise<void>;
export type SettingsSyncStatus = "local-only" | "pending" | "synced" | "sync-error";

interface SettingsStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

export function isValidGlucoseTarget(value: unknown): value is GlucoseTarget {
  if (!value || typeof value !== "object") return false;
  const target = value as Partial<GlucoseTarget>;
  return target.unit === "mg/dL" &&
    typeof target.low === "number" && Number.isFinite(target.low) && target.low > 0 &&
    typeof target.high === "number" && Number.isFinite(target.high) && target.high > target.low;
}

export function createInitialGlucoseSettings(
  recommendation: GlucoseRecommendation = demoGlucoseRecommendation
): GlucoseSettings {
  if (!recommendation.id || !isValidGlucoseTarget(recommendation.target)) {
    throw new Error("Invalid glucose recommendation.");
  }
  return {
    version: 1,
    preferredUnit: "mmol/L",
    target: { ...recommendation.target },
    targetSource: "recommended",
    recommendationId: recommendation.id,
    updatedAt: null
  };
}

export function isGlucoseSettings(value: unknown): value is GlucoseSettings {
  if (!value || typeof value !== "object") return false;
  const settings = value as Partial<GlucoseSettings>;
  return settings.version === 1 &&
    (settings.preferredUnit === "mmol/L" || settings.preferredUnit === "mg/dL") &&
    isValidGlucoseTarget(settings.target) &&
    (settings.targetSource === "recommended" || settings.targetSource === "user") &&
    typeof settings.recommendationId === "string" && settings.recommendationId.length > 0 &&
    (settings.updatedAt === null ||
      typeof settings.updatedAt === "string" && Number.isFinite(Date.parse(settings.updatedAt)));
}

// Inject an authenticated API call when a real backend exists. No requests are
// sent by default, and credentials/endpoints never live in the saved settings.
export function createGlucoseSettingsRepository(
  storage: SettingsStorage,
  sendToBackend?: GlucoseSettingsBackend
) {
  return {
    async load(initial: GlucoseSettings): Promise<GlucoseSettings> {
      const raw = await storage.getItem(glucoseSettingsKey);
      if (raw !== null) {
        const settings: unknown = JSON.parse(raw);
        if (!isGlucoseSettings(settings)) throw new Error("Invalid saved glucose settings.");
        // Ignore retired onboarding fields in previously saved settings.
        return {
          version: settings.version,
          preferredUnit: settings.preferredUnit,
          target: settings.target,
          targetSource: settings.targetSource,
          recommendationId: settings.recommendationId,
          updatedAt: settings.updatedAt
        };
      }
      const legacyUnit = await storage.getItem(legacyUnitKey);
      return legacyUnit === "mg/dL" || legacyUnit === "mmol/L"
        ? { ...initial, preferredUnit: legacyUnit }
        : initial;
    },
    async save(settings: GlucoseSettings): Promise<SettingsSyncStatus> {
      if (!isGlucoseSettings(settings)) throw new Error("Invalid glucose settings.");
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
