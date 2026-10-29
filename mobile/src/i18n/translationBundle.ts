import { TranslationLoadError } from "./translationErrors";

export const translationSchemaVersion = 1;
export const maxTranslationBytes = 1024 * 1024;
export type TranslationTree = { [key: string]: string | TranslationTree };
export type TranslationResources = Record<string, TranslationTree>;
export type TranslationCache = { etag: string; resources: TranslationResources; fetchedAt: number; lastCheckedAt: number; schemaVersion: number };

export function byteLength(text: string) {
  let bytes = 0;
  for (const char of text) {
    const point = char.codePointAt(0)!;
    bytes += point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
  }
  return bytes;
}
function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function tree(value: unknown, depth = 0): boolean {
  return depth < 32 && object(value) && Object.entries(value).every(([key, child]) =>
    Boolean(key) && !["__proto__", "prototype", "constructor"].includes(key) && (typeof child === "string" || tree(child, depth + 1)));
}
export function validResources(value: unknown): value is TranslationResources {
  return object(value) && Object.entries(value).every(([namespace, values]) => /^[a-z][\w-]*$/.test(namespace) && !["constructor", "prototype"].includes(namespace) && tree(values));
}
export function validEtag(value: unknown): value is string {
  return typeof value === "string" && /^"[^"\r\n]+"$/.test(value);
}
export function parseTranslation(text: string, language: string): TranslationResources {
  try {
    if (byteLength(text) > maxTranslationBytes) throw new Error();
    const body: unknown = JSON.parse(text);
    if (!object(body) || body.lang !== language || !validResources(body.resources)) throw new Error();
    return body.resources;
  } catch { throw new TranslationLoadError("invalid"); }
}
export function parseCache(text: string): TranslationCache {
  if (byteLength(text) > maxTranslationBytes + 4096) throw new Error("Invalid cache size");
  const value: unknown = JSON.parse(text);
  if (!object(value) || value.schemaVersion !== translationSchemaVersion || !validEtag(value.etag) || !validResources(value.resources)
    || !Number.isFinite(value.fetchedAt) || !Number.isFinite(value.lastCheckedAt) || Number(value.fetchedAt) < 0 || Number(value.lastCheckedAt) < 0
    || byteLength(JSON.stringify(value.resources)) > maxTranslationBytes) throw new Error("Invalid translation cache");
  return value as TranslationCache;
}
