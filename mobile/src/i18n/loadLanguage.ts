import { defaultLanguage, getLanguage } from "./languages";
import { registerLanguageResources, resources as bundledResources } from "./index";
import { appConfig } from "../../constants/appConfig";
import { fetchTranslation } from "./api/translationsApi";
import { listCachedLanguages, readTranslationCache, removeTranslationCache, writeTranslationCache } from "./api/translationCache";
import { parseCache, parseTranslation, translationSchemaVersion, validEtag, type TranslationCache, type TranslationTree } from "./translationBundle";
import { TranslationLoadError } from "./translationErrors";

export { TranslationLoadError } from "./translationErrors";
const inFlight = new Map<string, Promise<void>>();
const lastAttempt = new Map<string, number>();

async function readCache(code: string): Promise<TranslationCache | null> {
  let raw: string | null;
  try { raw = await readTranslationCache(code); } catch { return null; }
  if (raw === null) return null;
  try { return parseCache(raw); }
  catch { await removeTranslationCache(code).catch(() => undefined); return null; }
}

function request(code: string, cached: TranslationCache | null): Promise<void> {
  const existing = inFlight.get(code);
  if (existing) return existing;
  lastAttempt.set(code, Date.now());
  const operation = (async () => {
    const response = await fetchTranslation(code, cached?.etag);
    if (response.status === 304) {
      if (!cached) throw new TranslationLoadError("invalid");
      await writeTranslationCache(code, JSON.stringify({ ...cached, lastCheckedAt: Date.now() })).catch(() => undefined);
      return;
    }
    const resources = parseTranslation(response.text, code);
    if (!validEtag(response.etag)) throw new TranslationLoadError("invalid");
    const now = Date.now();
    await writeTranslationCache(code, JSON.stringify({ etag: response.etag, resources, fetchedAt: now, lastCheckedAt: now, schemaVersion: translationSchemaVersion })).catch(() => undefined);
    // Registration never changes the active language. Late responses for a
    // different language can only refresh that language's resources/cache.
    registerLanguageResources(code, resources);
  })();
  inFlight.set(code, operation);
  void operation.finally(() => { if (inFlight.get(code) === operation) inFlight.delete(code); }).catch(() => undefined);
  return operation;
}

function due(code: string, cached: TranslationCache) {
  const last = Math.max(cached.lastCheckedAt, lastAttempt.get(code) ?? 0);
  return Date.now() < last || Date.now() - last >= appConfig.translationRevalidateMs;
}

function missingGroups(expected: TranslationTree, cached: TranslationTree): boolean {
  return Object.entries(expected).some(([key, value]) => typeof value !== "string" &&
    (typeof cached[key] !== "object" || missingGroups(value, cached[key])));
}

async function ensureLanguage(code: string, force: boolean): Promise<void> {
  if (code === defaultLanguage) return;
  if (!getLanguage(code)) throw new TranslationLoadError("http", 404);
  const cached = await readCache(code);
  if (!cached) { await request(code, null); return; }
  registerLanguageResources(code, cached.resources);
  // New namespaces or reorganized groups refresh once at startup after an app update.
  // Ignore missing string leaves: the server intentionally filters keys by supported releases.
  const changedStructure = !lastAttempt.has(code) && missingGroups(bundledResources, cached.resources);
  if (force || changedStructure || due(code, cached)) void request(code, cached).catch(() => undefined);
}

// Explicit choices bypass the revalidation throttle; startup and foreground
// use the throttled entry point.
export const loadLanguage = (code: string): Promise<void> => ensureLanguage(code, true);
export const restoreLanguage = (code: string): Promise<void> => ensureLanguage(code, false);

export async function pruneTranslationCache(active: string, preference: string) {
  try {
    const explicit = preference === "system" ? null : preference;
    for (const code of await listCachedLanguages()) {
      if (code !== active && code !== explicit) await removeTranslationCache(code);
    }
  } catch { /* Storage availability must not block startup. */ }
}
