import { appConfig } from "../../../constants/appConfig";
import { TranslationLoadError } from "../translationErrors";
import { maxTranslationBytes } from "../translationBundle";
import { instrumentedFetch } from "../../telemetry";

export async function fetchTranslation(code: string, etag?: string) {
  const baseUrl = appConfig.translationsBaseUrl;
  if (!baseUrl || !/^https?:\/\//.test(baseUrl)) throw new TranslationLoadError("http");
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { timedOut = true; controller.abort(); reject(new TranslationLoadError("timeout")); }, appConfig.translationTimeoutMs);
  });
  try {
    return await Promise.race([timeout, (async () => {
      const response = await instrumentedFetch()(`${baseUrl.replace(/\/+$/, "")}/v1/translations/${encodeURIComponent(code)}`, {
        method: "GET", headers: { Accept: "application/json", ...(etag ? { "If-None-Match": etag } : {}) }, signal: controller.signal
      });
      if (response.status === 304) return { status: 304 as const };
      if (response.status !== 200) throw new TranslationLoadError("http", response.status);
      const length = response.headers.get("content-length");
      if (length && Number(length) > maxTranslationBytes) throw new TranslationLoadError("invalid");
      return { status: 200 as const, text: await response.text(), etag: response.headers.get("etag") };
    })()]);
  } catch (error) {
    if (error instanceof TranslationLoadError) throw error;
    throw new TranslationLoadError(timedOut ? "timeout" : "offline");
  } finally { if (timer) clearTimeout(timer); }
}
