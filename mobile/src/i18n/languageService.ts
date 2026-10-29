import i18n, { initializeI18n } from "./index";
import { defaultLanguage, getEnabledLanguages, getLanguageDirection, getSupportedLanguageCodes, type LanguagePreference } from "./languages";
import { loadLanguage } from "./loadLanguage";
import { resolveLanguage } from "./resolveLanguage";
import { readDeviceLanguageCodes } from "./api/deviceLocales";
import { clearLanguagePreference, readLanguagePreference, writeLanguagePreference } from "./api/languagePreferences";

export type LanguageError = "load" | "save" | "refresh" | null;
type LanguageSnapshot = { preference: LanguagePreference; activeLanguage: string; detectedLanguage: string; ready: boolean; error: LanguageError };
let snapshot: LanguageSnapshot = { preference: "system", activeLanguage: defaultLanguage, detectedLanguage: defaultLanguage, ready: false, error: null };
const listeners = new Set<() => void>();
let operations = Promise.resolve();
let initialization: Promise<void> | undefined;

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
  // Opening the picker can refresh its system preview without changing an
  // explicit active language or writing a preference.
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
    } catch {
      // Unavailable storage must not trap the user behind the splash screen.
      error = "load";
    }
    const preference = (stored ?? "system") as LanguagePreference;
    const detectedLanguage = detectLanguage();
    const activeLanguage = resolveLanguage({ storedChoice: preference, deviceLanguageCodes: [detectedLanguage], supportedCodes: supportedCodes() });
    await loadLanguage(activeLanguage);
    await initializeI18n(activeLanguage);
    publish({ preference, detectedLanguage, activeLanguage, ready: true, error });
  }).catch((error: unknown) => {
    initialization = undefined;
    throw error;
  });
  return initialization;
}

export async function setLanguage(preference: LanguagePreference): Promise<void> {
  await initLanguage();
  return enqueue(async () => {
    try {
      if (preference !== "system" && !supportedCodes().includes(preference)) throw new Error("Unsupported language preference");
      const detectedLanguage = detectLanguage();
      const activeLanguage = resolveLanguage({ storedChoice: preference, deviceLanguageCodes: [detectedLanguage], supportedCodes: supportedCodes() });
      await loadLanguage(activeLanguage);
      const previous = snapshot.preference;
      await writeLanguagePreference(preference);
      try {
        await i18n.changeLanguage(activeLanguage);
      } catch (error) {
        await writeLanguagePreference(previous);
        throw error;
      }
      publish({ preference, activeLanguage, detectedLanguage, error: null });
    } catch (error) {
      publish({ error: "save" });
      throw error;
    }
  });
}

export async function refreshSystemLanguage(): Promise<void> {
  await initLanguage();
  return enqueue(async () => {
    if (snapshot.preference !== "system") return;
    try {
      const detectedLanguage = detectLanguage();
      if (detectedLanguage !== snapshot.activeLanguage) {
        await loadLanguage(detectedLanguage);
        await i18n.changeLanguage(detectedLanguage);
      }
      publish({ activeLanguage: detectedLanguage, detectedLanguage, error: null });
    } catch (error) {
      publish({ error: "refresh" });
      throw error;
    }
  });
}
