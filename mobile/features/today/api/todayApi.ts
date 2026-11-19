import { z } from "zod";
import { instrumentedFetch } from "../../../src/telemetry";
import { todayPreferencesSchema, todaySummarySchema } from "../schemas/todayApi";

export interface TodayApiOptions {
  baseUrl: string;
  getAccessToken: () => Promise<string | null>;
  refreshAccessToken?: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}
export interface TodayFilters { timeZone: string; lowMgDl: number; highMgDl: number }
export class TodayApiError extends Error {
  constructor(readonly kind: "authentication" | "http" | "network" | "timeout" | "aborted" | "invalid_response", readonly status?: number) {
    super(`Today API: ${kind}`); this.name = "TodayApiError";
  }
}
export function createTodayApi(options: TodayApiOptions) {
  const fetchImpl = instrumentedFetch(options.fetchImpl ?? fetch);
  const timeoutMs = options.timeoutMs ?? 15_000;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError("Invalid timeout.");
  const origin = new URL(options.baseUrl);
  if (!["http:", "https:"].includes(origin.protocol)) throw new TypeError("Invalid API origin.");
  async function request<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal, body?: unknown): Promise<T> {
    const controller = new AbortController();
    let timedOut = false;
    const abort = () => controller.abort();
    if (signal?.aborted) controller.abort();
    else signal?.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    try {
      const send = async (token: string) => fetchImpl(new URL(path, origin).toString(), {
        method: body === undefined ? "GET" : "PATCH", signal: controller.signal,
        headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
      });
      const token = await options.getAccessToken();
      if (!token) throw new TodayApiError("authentication", 401);
      if (controller.signal.aborted) throw new TodayApiError(signal?.aborted ? "aborted" : "timeout");
      let response = await send(token);
      if (response.status === 401 && options.refreshAccessToken) {
        const renewed = await options.refreshAccessToken();
        if (!renewed) throw new TodayApiError("authentication", 401);
        if (controller.signal.aborted) throw new TodayApiError(signal?.aborted ? "aborted" : "timeout");
        response = await send(renewed);
      }
      if (!response.ok) throw new TodayApiError(response.status === 401 ? "authentication" : "http", response.status);
      const parsed = schema.safeParse(await response.json().catch(() => undefined));
      if (!parsed.success) throw new TodayApiError("invalid_response");
      return parsed.data;
    } catch (error) {
      if (error instanceof TodayApiError) throw error;
      throw new TodayApiError(signal?.aborted ? "aborted" : timedOut ? "timeout" : "network");
    } finally { clearTimeout(timer); signal?.removeEventListener("abort", abort); }
  }
  return {
    getSummary(filters: TodayFilters, signal?: AbortSignal) {
      const query = new URLSearchParams({ timezone: filters.timeZone, glucose_low_mg_dl: String(filters.lowMgDl), glucose_high_mg_dl: String(filters.highMgDl), limit: "10" });
      return request(`/api/v1/today?${query}`, todaySummarySchema, signal);
    },
    getPreferences: (signal?: AbortSignal) => request("/api/v1/me/today-preferences", todayPreferencesSchema, signal),
    setCarbohydrateLimit: (grams: string | null) => request("/api/v1/me/today-preferences", todayPreferencesSchema, undefined, { daily_carbohydrate_limit_g: grams })
  };
}
export type TodayApi = ReturnType<typeof createTodayApi>;
