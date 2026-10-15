import { createGlucoseSettingsApi, glucoseSettingsKey } from "../api/settingsRepository";
import {
  createGlucoseSettingsRepository,
  createInitialGlucoseSettings,
  isValidGlucoseTarget
} from "./glucoseSettings";
import type { GlucoseSettings } from "../types";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    async getItem(key: string) { return items.get(key) ?? null; },
    async setItem(key: string, value: string) { items.set(key, value); }
  };
}

const savedSettings = (): GlucoseSettings => ({
  ...createInitialGlucoseSettings(),
  updatedAt: "2026-10-15T10:00:00Z"
});

const repository = (storage: ReturnType<typeof memoryStorage>, sendToBackend?: (settings: GlucoseSettings) => Promise<void>) =>
  createGlucoseSettingsRepository(createGlucoseSettingsApi(storage, sendToBackend));

describe("glucose settings service", () => {
  it("uses a supplied target recommendation", async () => {
    const recommendation = { id: "suggestion-123", target: { low: 90, high: 126, unit: "mg/dL" as const }, isDemo: false };
    const loaded = await repository(memoryStorage()).load(createInitialGlucoseSettings(recommendation));
    expect(loaded.target).toEqual(recommendation.target);
    expect(loaded.recommendationId).toBe(recommendation.id);
  });

  it("preserves a legacy preferred unit", async () => {
    const storage = memoryStorage();
    storage.items.set("veriwell.glucose.preferredUnit.v1", "mg/dL");
    const loaded = await repository(storage).load(createInitialGlucoseSettings());
    expect(loaded.preferredUnit).toBe("mg/dL");
  });

  it("persists target changes and metadata", async () => {
    const storage = memoryStorage();
    const settings = { ...savedSettings(), target: { low: 90, high: 126, unit: "mg/dL" as const }, targetSource: "user" as const };
    expect(await repository(storage).save(settings)).toBe("local-only");
    expect(await repository(storage).load(createInitialGlucoseSettings())).toEqual(settings);
  });

  it("rejects invalid targets and corrupt settings", async () => {
    for (const target of [null, { low: 0, high: 100, unit: "mg/dL" }, { low: 100, high: 80, unit: "mg/dL" }, { low: 70, high: Infinity, unit: "mg/dL" }, { low: 4, high: 10, unit: "mmol/L" }]) {
      expect(isValidGlucoseTarget(target)).toBe(false);
    }
    const storage = memoryStorage();
    storage.items.set(glucoseSettingsKey, '{"version":99}');
    await expect(repository(storage).load(createInitialGlucoseSettings())).rejects.toThrow();
    await expect(repository(storage).save({ ...savedSettings(), target: { low: 180, high: 70, unit: "mg/dL" } as never })).rejects.toThrow();
  });

  it("syncs a detached snapshot after local persistence", async () => {
    const storage = memoryStorage();
    const settings = savedSettings();
    const settingsRepository = repository(storage, async (payload) => {
      expect(JSON.parse(storage.items.get(glucoseSettingsKey)!)).toEqual(settings);
      expect(payload).toEqual(settings);
      payload.target.low = 999;
    });
    expect(await settingsRepository.save(settings)).toBe("synced");
    expect(settings.target.low).toBe(70);
  });

  it("retains local data when backend sync fails and supports retry", async () => {
    const storage = memoryStorage();
    let failing = true;
    const settingsRepository = repository(storage, async () => { if (failing) throw new Error("offline"); });
    const settings = savedSettings();
    expect(await settingsRepository.save(settings)).toBe("sync-error");
    expect(await settingsRepository.load(createInitialGlucoseSettings())).toEqual(settings);
    failing = false;
    expect(await settingsRepository.save(settings)).toBe("synced");
  });

  it("does not transmit when local persistence fails", async () => {
    let backendCalled = false;
    const storage = {
      items: new Map<string, string>(),
      async getItem() { return null; },
      async setItem() { throw new Error("storage full"); }
    };
    await expect(repository(storage, async () => { backendCalled = true; }).save(savedSettings())).rejects.toThrow();
    expect(backendCalled).toBe(false);
  });

  it("removes retired onboarding metadata on load", async () => {
    const storage = memoryStorage();
    const settings = { ...savedSettings(), preferredUnit: "mg/dL" as const, target: { low: 90, high: 126, unit: "mg/dL" as const } };
    storage.items.set(glucoseSettingsKey, JSON.stringify({ ...settings, setupCompleted: false }));
    const loaded = await repository(storage).load(createInitialGlucoseSettings());
    expect(loaded).toEqual(settings);
    expect("setupCompleted" in loaded).toBe(false);
  });
});
