import { z } from "zod";
import { imageBody } from "./imageBody";
import { ImageApiError, uploadedImageSchema, type ImageApi, type ImageUploadOptions, type PreparedImage, type UploadedImage } from "../types";

export { ImageApiError } from "../types";
export type { ImageApi, ImageUploadOptions } from "../types";

export interface ImageApiOptions {
  baseUrl: string;
  getAccessToken: () => Promise<string | null>;
  refreshAccessToken?: () => Promise<string | null>;
  createXHR?: () => XMLHttpRequest;
  timeoutMs?: number;
}
export function createImageApi(options: ImageApiOptions): ImageApi {
  const origin = new URL(options.baseUrl);
  if (!["http:", "https:"].includes(origin.protocol)) throw new TypeError("Invalid API origin.");
  const timeoutMs = options.timeoutMs ?? 120_000;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError("Invalid upload timeout.");

  async function upload(image: PreparedImage, uploadId: string, config: ImageUploadOptions): Promise<UploadedImage> {
    z.uuid().parse(uploadId);
    const cancelled = () => { if (config.signal.aborted) throw new ImageApiError("cancelled"); };
    cancelled();
    const token = await options.getAccessToken();
    cancelled();
    if (!token) throw new ImageApiError("authentication", 401);
    const body = await imageBody(image);
    cancelled();
    function send(access: string): Promise<{ status: number; text: string }> {
      return new Promise((resolve, reject) => {
        const xhr = options.createXHR?.() ?? new XMLHttpRequest();
        const abort = () => { xhr.abort(); reject(new ImageApiError("cancelled")); };
        xhr.open("POST", new URL("/api/v1/images", origin).toString());
        xhr.timeout = timeoutMs;
        xhr.setRequestHeader("Authorization", `Bearer ${access}`);
        xhr.setRequestHeader("Accept", "application/json");
        xhr.setRequestHeader("Idempotency-Key", uploadId);
        // The native/browser transport supplies the multipart boundary.
        xhr.upload.onprogress = event => {
          if (!config.signal.aborted && event.lengthComputable && event.total > 0) {
            config.onProgress(Math.min(1, Math.max(0, event.loaded / event.total)));
          }
        };
        xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText });
        xhr.onerror = () => reject(new ImageApiError("network"));
        xhr.ontimeout = () => reject(new ImageApiError("timeout"));
        xhr.onabort = () => reject(new ImageApiError("cancelled"));
        xhr.onloadend = () => config.signal.removeEventListener("abort", abort);
        config.signal.addEventListener("abort", abort, { once: true });
        if (config.signal.aborted) { abort(); return; }
        xhr.send(body);
      });
    }
    let response = await send(token);
    if (response.status === 401 && options.refreshAccessToken) {
      const refreshed = await options.refreshAccessToken();
      cancelled();
      if (refreshed) { config.onProgress(0); response = await send(refreshed); }
    }
    cancelled();
    if (response.status === 401) throw new ImageApiError("authentication", 401);
    if (response.status < 200 || response.status >= 300) throw new ImageApiError("http", response.status);
    try { return uploadedImageSchema.parse(JSON.parse(response.text)); }
    catch { throw new ImageApiError("invalid_response", response.status); }
  }
  return { upload };
}
