import { z } from "zod";
import { storeContent } from "./storedContent";
import { ImageApiError, type ImageContentApi } from "../types";

interface Options {
  baseUrl: string;
  getAccessToken: () => Promise<string | null>;
  refreshAccessToken?: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
}

export function createImageContentApi(options: Options): ImageContentApi {
  const origin = new URL(options.baseUrl);
  if (!["http:", "https:"].includes(origin.protocol)) throw new TypeError("Invalid API origin.");
  const fetchImpl = options.fetchImpl ?? fetch;
  return {
    async load(id, signal) {
      z.uuid().parse(id);
      const controller = new AbortController();
      const abort = () => controller.abort();
      if (signal.aborted) controller.abort();
      signal.addEventListener("abort", abort, { once: true });
      let timedOut = false;
      const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 120_000);
      const cancelled = () => { if (controller.signal.aborted) throw new ImageApiError(timedOut ? "timeout" : "cancelled"); };
      try {
        cancelled();
        const token = await options.getAccessToken();
        cancelled();
        if (!token) throw new ImageApiError("authentication", 401);
        const send = (access: string) => fetchImpl(new URL(`/api/v1/images/${encodeURIComponent(id)}/content`, origin).toString(), {
          headers: { Authorization: `Bearer ${access}` }, cache: "no-store", signal: controller.signal
        });
        let response = await send(token);
        if (response.status === 401 && options.refreshAccessToken) {
          const refreshed = await options.refreshAccessToken();
          cancelled();
          if (refreshed) response = await send(refreshed);
        }
        cancelled();
        if (!response.ok) throw new ImageApiError(response.status === 401 ? "authentication" : "http", response.status);
        const content = await storeContent(response);
        if (controller.signal.aborted) { await content.release(); cancelled(); }
        return content;
      } catch (error) {
        cancelled();
        if (error instanceof ImageApiError) throw error;
        throw new ImageApiError("network");
      } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
      }
    }
  };
}
