import i18n, { initializeI18n } from "./index";
import { defaultLanguage, getEnabledLanguages, getLanguageDirection, getSupportedLanguageCodes, type LanguagePreference } from "./languages";
import { loadLanguage, restoreLanguage, pruneTranslationCache } from "./loadLanguage";
import { resolveLanguage } from "./resolveLanguage";
import { readDeviceLanguageCodes } from "./api/deviceLocales";
import { clearLanguagePreference, readLanguagePreference, writeLanguagePreference } from "./api/languagePreferences";

export type LanguageError = "load" | "save" | "refresh" | "download" | null;
type LanguageSnapshot = { preference: LanguagePreference; activeLanguage: string; detectedLanguage: string; ready: boolean; error: LanguageError; pendingLanguage: LanguagePreference | null; retryChoice: LanguagePreference | null };
let snapshot: LanguageSnapshot = { preference: "system", activeLanguage: defaultLanguage, detectedLanguage: defaultLanguage, ready: false, error: null, pendingLanguage: null, retryChoice: null };
const listeners = new Set<() => void>();
let operations = Promise.resolve();
let initialization: Promise<void> | undefined;
let selectionRevision = 0;

function publish(update: Partial<LanguageSnapshot>) {
  snapshot = { ...snapshot, ...update };
  listeners.forEach((listener) => listener());
}
function enqueue(operation: () => Promise<void>) {
  const result = operations.then(operation);
  operations = result.catch(() => undefined);
  return result;
}
export const getAvailableLanguages = () => getEnabledLanguages(__DEV__);
const supportedCodes = () => getSupportedLanguageCodes(__DEV__);
export const getLanguageSnapshot = () => snapshot;
export const getLanguagePreference = () => snapshot.preference;
export const getActiveLanguage = () => i18n.language || defaultLanguage;
export const getDirection = () => getLanguageDirection(getActiveLanguage());
export function subscribeLanguage(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function detectLanguage() {
  return resolveLanguage({ deviceLanguageCodes: readDeviceLanguageCodes(), supportedCodes: supportedCodes() });
}
export function refreshDetectedLanguage() {
  try { publish({ detectedLanguage: detectLanguage() }); }
  catch { publish({ error: "refresh" }); }
}

export function initLanguage(): Promise<void> {
  initialization ??= enqueue(async () => {
    let stored: string | null = null;
    let error: LanguageError = null;
    try {
      stored = await readLanguagePreference();
      if (stored !== null && stored !== "system" && !supportedCodes().includes(stored)) {
        stored = null;
        await clearLanguagePreference();
      }
    } catch { error = "load"; }
    const preference = (stored ?? "system") as LanguagePreference;
    const detectedLanguage = detectLanguage();
    let activeLanguage = resolveLanguage({ storedChoice: preference, deviceLanguageCodes: [detectedLanguage], supportedCodes: supportedCodes() });
    try { await restoreLanguage(activeLanguage); }
    catch { activeLanguage = defaultLanguage; }
    // A failed download is a session fallback, never a new saved preference.
    await initializeI18n(activeLanguage);
    await pruneTranslationCache(activeLanguage, preference);
    publish({ preference, detectedLanguage, activeLanguage, ready: true, error });
  }).catch((error: unknown) => { initialization = undefined; throw error; });
  return initialization;
}

export async function setLanguage(preference: LanguagePreference): Promise<void> {
  const revision = ++selectionRevision;
  await initLanguage();
  if (revision !== selectionRevision) return;
  let downloaded = false;
  publish({ pendingLanguage: preference, retryChoice: null, error: null });
  try {
    if (preference !== "system" && !supportedCodes().includes(preference)) throw new Error("Unsupported language preference");
    const detectedLanguage = detectLanguage();
    const activeLanguage = resolveLanguage({ storedChoice: preference, deviceLanguageCodes: [detectedLanguage], supportedCodes: supportedCodes() });
    // Fetches may overlap. Only persistence/activation are serialized, and a
    // stale selection cannot commit after a later selection has been requested.
    await loadLanguage(activeLanguage);
    downloaded = true;
    if (revision !== selectionRevision) return;
    await enqueue(async () => {
      if (revision !== selectionRevision) return;
      const previous = snapshot.preference;
      await writeLanguagePreference(preference);
      if (revision !== selectionRevision) { await writeLanguagePreference(previous); return; }
      try { await i18n.changeLanguage(activeLanguage); }
      catch (error) { await writeLanguagePreference(previous); throw error; }
      publish({ preference, activeLanguage, detectedLanguage, error: null, pendingLanguage: null, retryChoice: null });
    });
  } catch (error) {
    if (revision !== selectionRevision) return;
    publish({ error: downloaded ? "save" : "download", pendingLanguage: null, retryChoice: preference });
    throw error;
  }
}

export async function refreshSystemLanguage(): Promise<void> {
  await initLanguage();
  if (snapshot.pendingLanguage !== null) return;
  const revision = selectionRevision;
  const detectedLanguage = snapshot.preference === "system" ? detectLanguage() : snapshot.detectedLanguage;
  const activeLanguage = snapshot.preference === "system" ? detectedLanguage : snapshot.preference;
  try {
    // This also retries an explicit preference that fell back to English at
    // startup, and revalidates cached explicit choices subject to the throttle.
    await restoreLanguage(activeLanguage);
    await enqueue(async () => {
      if (revision !== selectionRevision) return;
      if (activeLanguage !== snapshot.activeLanguage) await i18n.changeLanguage(activeLanguage);
      publish({ activeLanguage, detectedLanguage });
    });
  } catch { /* Foreground failures retain resources/preference without a dialog. */ }
}
