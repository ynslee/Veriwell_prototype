import { t } from "i18next";
import type { GlucoseRecommendation, GlucoseSettings, GlucoseTarget } from "../types";
import { demoGlucoseRecommendation as apiDemoGlucoseRecommendation } from "../api/mockGlucoseSettings.ts";
import { getGlucoseSettingsApi } from "../api/settingsRepository.ts";
import type {
  GlucoseSettingsApi, GlucoseSettingsBackend, SettingsSyncStatus
} from "../api/settingsRepository";

export const demoGlucoseRecommendation = apiDemoGlucoseRecommendation;
export type { GlucoseSettingsBackend, SettingsSyncStatus } from "../api/settingsRepository";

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
    throw new Error(t("glucose:errors.invalidRecommendation"));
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

export function createGlucoseSettingsRepository(
  apiOrBackend?: GlucoseSettingsApi | GlucoseSettingsBackend,
  sendToBackend?: GlucoseSettingsBackend
) {
  const api = typeof apiOrBackend === "function" || apiOrBackend === undefined
    ? getGlucoseSettingsApi(apiOrBackend)
    : apiOrBackend;
  return {
    async load(initial: GlucoseSettings): Promise<GlucoseSettings> {
      const raw = await api.loadSavedSettings();
      if (raw !== null) {
        const settings: unknown = JSON.parse(raw);
        if (!isGlucoseSettings(settings)) throw new Error(t("glucose:errors.invalidSavedSettings"));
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
      const legacyUnit = await api.loadLegacyUnit();
      return legacyUnit === "mg/dL" || legacyUnit === "mmol/L"
        ? { ...initial, preferredUnit: legacyUnit }
        : initial;
    },
    async save(settings: GlucoseSettings): Promise<SettingsSyncStatus> {
      if (!isGlucoseSettings(settings)) throw new Error(t("glucose:errors.invalidSettings"));
      return api.save(settings);
    }
  };
}
