import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createGlucoseSettingsApi, glucoseSettingsKey
} from "../features/glucose/api/settingsRepository.ts";
import {
  createGlucoseSettingsRepository, createInitialGlucoseSettings,
  isValidGlucoseTarget
} from "../features/glucose/services/glucoseSettings.ts";

function memoryStorage() {
  const items = new Map();
  return {
    items,
    async getItem(key) { return items.get(key) ?? null; },
    async setItem(key, value) { items.set(key, value); }
  };
}
const savedSettings = () => ({ ...createInitialGlucoseSettings(), updatedAt: "2026-10-15T10:00:00Z" });
const repository = (storage, sendToBackend) =>
  createGlucoseSettingsRepository(createGlucoseSettingsApi(storage, sendToBackend));

test("initial settings use a supplied target suggestion", async () => {
  const recommendation = { id: "suggestion-123", target: { low: 90, high: 126, unit: "mg/dL" }, isDemo: false };
  const initial = createInitialGlucoseSettings(recommendation);
  const settingsRepository = repository(memoryStorage());
  const loaded = await settingsRepository.load(initial);
  assert.deepEqual(loaded.target, recommendation.target);
  assert.equal(loaded.recommendationId, recommendation.id);
  assert.equal(loaded.targetSource, "recommended");
});

test("legacy preferred unit is preserved", async () => {
  const storage = memoryStorage();
  storage.items.set("veriwell.glucose.preferredUnit.v1", "mg/dL");
  const loaded = await repository(storage).load(createInitialGlucoseSettings());
  assert.equal(loaded.preferredUnit, "mg/dL");
});

test("target changes and metadata survive reload and override new suggestions", async () => {
  const settingsRepository = repository(memoryStorage());
  const settings = { ...savedSettings(), target: { low: 90, high: 126, unit: "mg/dL" }, targetSource: "user" };
  assert.equal(await settingsRepository.save(settings), "local-only");
  const reloaded = await settingsRepository.load(createInitialGlucoseSettings());
  assert.deepEqual(reloaded, settings);
});

test("invalid targets and corrupt settings are rejected", async () => {
  for (const target of [null, { low: 0, high: 100, unit: "mg/dL" }, { low: 100, high: 80, unit: "mg/dL" }, { low: 70, high: Infinity, unit: "mg/dL" }, { low: 4, high: 10, unit: "mmol/L" }]) {
    assert.equal(isValidGlucoseTarget(target), false);
  }
  const storage = memoryStorage();
  const settingsRepository = repository(storage);
  storage.items.set(glucoseSettingsKey, '{"version":99}');
  await assert.rejects(settingsRepository.load(createInitialGlucoseSettings()));
  await assert.rejects(settingsRepository.save({ ...savedSettings(), target: { low: 180, high: 70, unit: "mg/dL" } }));
});

test("backend receives the canonical snapshot only after local persistence", async () => {
  const storage = memoryStorage();
  const settings = savedSettings();
  const settingsRepository = repository(storage, async (payload) => {
    assert.deepEqual(JSON.parse(storage.items.get(glucoseSettingsKey)), settings);
    assert.deepEqual(payload, settings);
    payload.target.low = 999;
  });
  assert.equal(await settingsRepository.save(settings), "synced");
  assert.equal(settings.target.low, 70);
});

test("backend failure retains the latest local data and can be retried", async () => {
  const storage = memoryStorage();
  let failing = true;
  const settingsRepository = repository(storage, async () => { if (failing) throw new Error("offline"); });
  const settings = savedSettings();
  assert.equal(await settingsRepository.save(settings), "sync-error");
  assert.deepEqual(await settingsRepository.load(createInitialGlucoseSettings()), settings);
  failing = false;
  assert.equal(await settingsRepository.save(settings), "synced");
});

test("local write failure prevents backend transmission", async () => {
  let backendCalled = false;
  const storage = { async getItem() { return null; }, async setItem() { throw new Error("storage full"); } };
  const settingsRepository = repository(storage, async () => { backendCalled = true; });
  await assert.rejects(settingsRepository.save(savedSettings()));
  assert.equal(backendCalled, false);
});

test("retired onboarding metadata is removed while keeping saved target and unit", async () => {
  const storage = memoryStorage();
  const settings = { ...savedSettings(), preferredUnit: "mg/dL", target: { low: 90, high: 126, unit: "mg/dL" } };
  storage.items.set(glucoseSettingsKey, JSON.stringify({ ...settings, setupCompleted: false }));
  const settingsRepository = repository(storage);
  const loaded = await settingsRepository.load(createInitialGlucoseSettings());
  assert.deepEqual(loaded, settings);
  assert.equal("setupCompleted" in loaded, false);
});
