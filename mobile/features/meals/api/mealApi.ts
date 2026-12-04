import { z } from "zod";
import { instrumentedFetch } from "../../../src/telemetry";
import * as schemas from "../schemas/mealApi";
import type * as Dto from "./mealDtos";

export interface MealApiOptions {
  baseUrl: string;
  getAccessToken: () => Promise<string | null>;
  refreshAccessToken?: () => Promise<string | null>;
  fetchImpl?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
}
export interface ApiRequestOptions { signal?: AbortSignal }
export interface ApiPage { cursor?: string; limit?: number }
export interface ApiFoodFilters { sources?: string[]; market?: string; locale?: string }
export interface ApiFoodSearch extends ApiPage, ApiFoodFilters { q: string; preparation?: Dto.CookingMethodDto }
export interface ApiMealRange extends ApiPage { from?: string; to?: string }
export type MealApiErrorKind = "authentication" | "network" | "timeout" | "http" | "invalid_response";
export class MealApiError extends Error {
  constructor(readonly kind: MealApiErrorKind, message: string, readonly status?: number, readonly code?: string, readonly details?: unknown) {
    super(message); this.name = "MealApiError";
  }
}

export function createMealApi(options: MealApiOptions) {
  const fetchImpl = instrumentedFetch(options.fetchImpl ?? fetch);
  const timeoutMs = options.timeoutMs ?? 15_000;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError("Invalid request timeout.");
  const origin = new URL(options.baseUrl);
  if (!["http:", "https:"].includes(origin.protocol)) throw new TypeError("Invalid API origin.");
  const query = (values: Record<string, string | number | boolean | string[] | undefined>) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined) params.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    return params.size ? `?${params.toString()}` : "";
  };
  async function request<T>(method: string, path: string, responseSchema: z.ZodType<T>, body?: unknown, headers: Record<string, string> = {}, config: ApiRequestOptions = {}): Promise<T> {
    const token = await options.getAccessToken();
    if (!token) throw new MealApiError("authentication", "Authentication required.", 401, "AUTHENTICATION_REQUIRED");
    const controller = new AbortController();
    let timedOut = false;
    const abort = () => controller.abort();
    if (config.signal?.aborted) controller.abort();
    else config.signal?.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    let response: Response;
    let payload: unknown;
    try {
      const send = (access: string) => fetchImpl(new URL(`/api/v1${path}`, origin).toString(), {
        method, headers: { Accept: "application/json", Authorization: `Bearer ${access}`,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: controller.signal
      });
      response = await send(token);
      if (response.status === 401 && options.refreshAccessToken) {
        const refreshed = await options.refreshAccessToken();
        if (refreshed) response = await send(refreshed);
      }
      if (response.status !== 204) {
        try { payload = await response.json(); }
        catch (cause) { if (controller.signal.aborted) throw cause; throw new MealApiError("invalid_response", "Invalid JSON response.", response.status); }
      }
    } catch (cause) {
      if (cause instanceof MealApiError) throw cause;
      if (config.signal?.aborted) throw cause;
      if (timedOut) throw new MealApiError("timeout", "Meal request timed out.");
      throw new MealApiError("network", "Meal request failed.");
    } finally {
      clearTimeout(timer);
      config.signal?.removeEventListener("abort", abort);
    }
    if (!response.ok) {
      const parsed = schemas.ErrorSchema.safeParse(payload);
      if (!parsed.success) throw new MealApiError("http", "Meal request rejected.", response.status);
      throw new MealApiError(response.status === 401 ? "authentication" : "http", parsed.data.error.message,
        response.status, parsed.data.error.code, parsed.data.error.details);
    }
    const parsed = responseSchema.safeParse(payload);
    if (!parsed.success) throw new MealApiError("invalid_response", "Meal response violates the contract.", response.status);
    return parsed.data;
  }
  const id = (value: string) => encodeURIComponent(value);
  const revision = (value: number) => {
    if (!Number.isInteger(value) || value < 1) throw new TypeError("Invalid revision.");
    return { "If-Match": `"${value}"` };
  };
  return {
    listProviders: async (config?: ApiRequestOptions): Promise<Dto.ProviderListDto> => request("GET", "/food-providers", schemas.ProviderListSchema, undefined, {}, config),
    listComponents: async (config?: ApiRequestOptions): Promise<Dto.ComponentListDto> => request("GET", "/nutrient-components", schemas.ComponentListSchema, undefined, {}, config),
    searchFoods: async (filters: ApiFoodSearch, config?: ApiRequestOptions): Promise<Dto.FoodPageDto> => request("GET", `/foods${query({ ...filters })}`, schemas.FoodPageSchema, undefined, {}, config),
    getFood: async (foodId: string, sourceRecordId?: string, config?: ApiRequestOptions): Promise<Dto.FoodDto> => request("GET", `/foods/${id(foodId)}${query({ source_record_id: sourceRecordId })}`, schemas.FoodSchema, undefined, {}, config),
    lookupBarcode: async (gtin: string, filters: ApiFoodFilters = {}, config?: ApiRequestOptions): Promise<Dto.BarcodeResultDto> => request("GET", `/foods/barcode/${id(gtin)}${query({ ...filters })}`, schemas.BarcodeResultSchema, undefined, {}, config),
    listCustomFoods: async (page: ApiPage = {}, config?: ApiRequestOptions): Promise<Dto.CustomFoodPageDto> => request("GET", `/custom-foods${query({ ...page })}`, schemas.CustomFoodPageSchema, undefined, {}, config),
    createCustomFood: async (input: Dto.CustomFoodWriteDto, config?: ApiRequestOptions): Promise<Dto.CustomFoodDto> => request("POST", "/custom-foods", schemas.CustomFoodSchema, schemas.CustomFoodWriteSchema.parse(input), {}, config),
    getCustomFood: async (customId: string, config?: ApiRequestOptions): Promise<Dto.CustomFoodDto> => request("GET", `/custom-foods/${id(customId)}`, schemas.CustomFoodSchema, undefined, {}, config),
    updateCustomFood: async (customId: string, input: Dto.CustomFoodPatchDto, version: number, config?: ApiRequestOptions): Promise<Dto.CustomFoodDto> => request("PATCH", `/custom-foods/${id(customId)}`, schemas.CustomFoodSchema, schemas.CustomFoodPatchSchema.parse(input), revision(version), config),
    deleteCustomFood: async (customId: string, version: number, config?: ApiRequestOptions): Promise<void> => request("DELETE", `/custom-foods/${id(customId)}`, z.undefined(), undefined, revision(version), config),
    preview: async (input: Dto.MealCreateDto, config?: ApiRequestOptions): Promise<Dto.MealPreviewDto> => request("POST", "/meal-previews", schemas.MealPreviewSchema, schemas.MealCreateSchema.parse(input), {}, config),
    save: async (input: Dto.MealCreateDto, key: string, config?: ApiRequestOptions): Promise<Dto.MealDto> => {
      if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) throw new TypeError("Invalid idempotency key.");
      return request("POST", "/meals", schemas.MealSchema, schemas.MealCreateSchema.parse(input), { "Idempotency-Key": key }, config);
    },
    listMeals: async (range: ApiMealRange = {}, config?: ApiRequestOptions): Promise<Dto.MealPageDto> => request("GET", `/meals${query({ ...range })}`, schemas.MealPageSchema, undefined, {}, config),
    getMeal: async (mealId: string, config?: ApiRequestOptions): Promise<Dto.MealDto> => request("GET", `/meals/${id(mealId)}`, schemas.MealSchema, undefined, {}, config),
    copyMeal: async (mealId: string, input: Dto.MealPatchDto, version: number, key: string, config?: ApiRequestOptions): Promise<Dto.MealDto> => {
      if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) throw new TypeError("Invalid idempotency key.");
      return request("POST", `/meals/${id(mealId)}/copy`, schemas.MealSchema, schemas.MealPatchSchema.parse(input), { ...revision(version), "Idempotency-Key": key }, config);
    },
    updateMeal: async (mealId: string, input: Dto.MealPatchDto, version: number, config?: ApiRequestOptions): Promise<Dto.MealDto> => request("PATCH", `/meals/${id(mealId)}`, schemas.MealSchema, schemas.MealPatchSchema.parse(input), revision(version), config),
    deleteMeal: async (mealId: string, version: number, config?: ApiRequestOptions): Promise<void> => request("DELETE", `/meals/${id(mealId)}`, z.undefined(), undefined, revision(version), config),
    listRevisions: async (mealId: string, page: ApiPage = {}, config?: ApiRequestOptions): Promise<Dto.MealRevisionPageDto> => request("GET", `/meals/${id(mealId)}/revisions${query({ ...page })}`, schemas.MealRevisionPageSchema, undefined, {}, config),
    getRevision: async (mealId: string, version: number, config?: ApiRequestOptions): Promise<Dto.MealRevisionDto> => request("GET", `/meals/${id(mealId)}/revisions/${version}`, schemas.MealRevisionSchema, undefined, {}, config),
    listSymptoms: async (includeRetired = false, config?: ApiRequestOptions): Promise<Dto.SymptomListDto> => request("GET", `/symptoms${query({ include_retired: includeRetired })}`, schemas.SymptomListSchema, undefined, {}, config),
    createSymptom: async (input: Dto.SymptomWriteDto, config?: ApiRequestOptions): Promise<Dto.SymptomDto> =>
      request("POST", "/symptoms", schemas.SymptomSchema, schemas.SymptomWriteSchema.parse(input), {}, config),
    getPreferences: async (config?: ApiRequestOptions): Promise<Dto.DisplayPreferencesDto> => request("GET", "/me/nutrition-display-preferences", schemas.DisplayPreferencesSchema, undefined, {}, config),
    updatePreferences: async (input: Dto.DisplayPreferencesWriteDto, version: number, config?: ApiRequestOptions): Promise<Dto.DisplayPreferencesDto> => request("PUT", "/me/nutrition-display-preferences", schemas.DisplayPreferencesSchema, schemas.DisplayPreferencesWriteSchema.parse(input), revision(version), config)
  };
}
export type MealApi = ReturnType<typeof createMealApi>;
