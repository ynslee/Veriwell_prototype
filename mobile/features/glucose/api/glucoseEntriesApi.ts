import { t } from "i18next";
import { instrumentedFetch } from "../../../src/telemetry";
import {
  glucoseApiErrorEnvelopeSchema,
  glucoseEntryCreateRequestSchema,
  glucoseEntryResponseSchema,
  glucoseEntryPageSchema,
  glucoseTagPageSchema,
  glucoseTagResponseSchema,
  type GlucoseEntryCreateRequest,
  type GlucoseEntryResponse,
  type GlucoseTagResponse,
  type GlucoseEntryPage,
  type GlucoseTagPage
} from "../schemas/glucoseApi";

export type GlucoseApiErrorKind = "authentication" | "network" | "timeout" | "http" | "invalid_response";

export class GlucoseApiError extends Error {
  readonly kind: GlucoseApiErrorKind;
  readonly status?: number;
  readonly code?: string;
  readonly details?: unknown;
  readonly cause?: unknown;

  constructor(kind: GlucoseApiErrorKind, message: string, options: { status?: number; code?: string; details?: unknown; cause?: unknown } = {}) {
    super(message);
    this.name = "GlucoseApiError";
    this.kind = kind;
    this.status = options.status;
    this.code = options.code;
    this.details = options.details;
    this.cause = options.cause;
  }
}

export interface GlucoseEntriesApiOptions {
  /** Origin of the backend, for example `http://localhost:8000`. */
  baseUrl: string;
  /** Returns the current access token from the app's auth/session layer. */
  getAccessToken: () => Promise<string | null>;
  /** Refreshes a rejected token once; write requests are never replayed for network failures. */
  refreshAccessToken?: () => Promise<string | null>;
  /** Injectable to keep API tests independent of the network. */
  fetchImpl?: FetchImplementation;
  /** Upper bound for one request. Writes are not automatically retried. */
  timeoutMs?: number;
}

export type FetchImplementation = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface GlucoseEntryListOptions {
  cursor?: string;
  from?: string;
  to?: string;
  limit?: number;
  signal?: AbortSignal;
}

export interface GlucoseEntriesApi {
  create: (request: GlucoseEntryCreateRequest, options?: { signal?: AbortSignal }) => Promise<GlucoseEntryResponse>;
  updateEntry: (entryId: string, request: GlucoseEntryCreateRequest, options?: { signal?: AbortSignal }) => Promise<GlucoseEntryResponse>;
  deleteEntry: (entryId: string, options?: { signal?: AbortSignal }) => Promise<void>;
  listTags: (options?: { signal?: AbortSignal }) => Promise<GlucoseTagResponse[]>;
  createTag: (name: string, options?: { signal?: AbortSignal }) => Promise<GlucoseTagResponse>;
  listEntries: (options?: GlucoseEntryListOptions) => Promise<GlucoseEntryPage>;
  listTagPage: (options?: { cursor?: string; includeArchived?: boolean; signal?: AbortSignal }) => Promise<GlucoseTagPage>;
}

const ENTRIES_PATH = "/api/v1/glucose-entries";
const TAGS_PATH = "/api/v1/tags";
const DEFAULT_TIMEOUT_MS = 15_000;

export function createGlucoseEntriesApi({
  baseUrl,
  getAccessToken,
  refreshAccessToken,
  fetchImpl: rawFetch = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS
}: GlucoseEntriesApiOptions): GlucoseEntriesApi {
  const fetchImpl = instrumentedFetch(rawFetch);
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError("timeoutMs must be a positive finite number.");

  const requestJson = async (path: string, method: "GET" | "POST" | "PATCH" | "DELETE", body?: unknown, signal?: AbortSignal) => {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new GlucoseApiError("authentication", t("glucose:errors.signInRequired"), {
        status: 401, code: "AUTHENTICATION_REQUIRED"
      });
    }

    const controller = new AbortController();
    let timedOut = false;
    const onCallerAbort = () => controller.abort();
    if (signal?.aborted) controller.abort();
    else signal?.addEventListener("abort", onCallerAbort, { once: true });
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    let response: Response;
    let payload: unknown;
    try {
      const send = (token: string) => fetchImpl(new URL(path, baseUrl).toString(), {
          method,
          headers: {
            Accept: "application/json",
            ...(body === undefined ? {} : { "Content-Type": "application/json" }),
            Authorization: `Bearer ${token}`
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          signal: controller.signal
        });
      response = await send(accessToken);
      if (response.status === 401 && refreshAccessToken) {
        const renewedToken = await refreshAccessToken();
        if (renewedToken) response = await send(renewedToken);
      }
      payload = response.status === 204 ? undefined : await readJson(response);
    } catch (cause) {
      if (signal?.aborted || (isAbortError(cause) && !timedOut)) throw cause;
      if (timedOut) throw new GlucoseApiError("timeout", t("glucose:errors.requestTimeout"), { code: "REQUEST_TIMEOUT", cause });
      throw new GlucoseApiError("network", t("glucose:errors.networkFailure"), { cause });
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", onCallerAbort);
    }

    if (!response.ok) {
      const parsedError = glucoseApiErrorEnvelopeSchema.safeParse(payload);
      if (parsedError.success) {
        const { code, message, details } = parsedError.data.error;
        throw new GlucoseApiError(response.status === 401 ? "authentication" : "http", message, {
          status: response.status, code, details
        });
      }
      throw new GlucoseApiError(response.status === 401 ? "authentication" : "http", t("glucose:errors.requestFailure"), {
        status: response.status, code: "REQUEST_FAILED"
      });
    }
    return { response, payload };
  };

  return {
    async listEntries(options = {}) {
      const params = new URLSearchParams({ limit: String(options.limit ?? 50) });
      if (options.cursor) params.set("cursor", options.cursor);
      if (options.from) params.set("from", options.from);
      if (options.to) params.set("to", options.to);
      const { payload } = await requestJson(`${ENTRIES_PATH}?${params}`, "GET", undefined, options.signal);
      const parsed = glucoseEntryPageSchema.safeParse(payload);
      if (!parsed.success) throw new GlucoseApiError("invalid_response", t("glucose:errors.invalidHistoryResponse"));
      return parsed.data;
    },
    async listTagPage(options = {}) {
      const params = new URLSearchParams({ limit: "100", include_archived: String(options.includeArchived ?? false) });
      if (options.cursor) params.set("cursor", options.cursor);
      const { payload } = await requestJson(`${TAGS_PATH}?${params}`, "GET", undefined, options.signal);
      const parsed = glucoseTagPageSchema.safeParse(payload);
      if (!parsed.success) throw new GlucoseApiError("invalid_response", t("glucose:errors.invalidTagPageResponse"));
      return parsed.data;
    },
    async create(request, options = {}) {
      const validatedRequest = glucoseEntryCreateRequestSchema.parse(request);
      const { response, payload } = await requestJson(ENTRIES_PATH, "POST", validatedRequest, options.signal);
      const parsed = glucoseEntryResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new GlucoseApiError("invalid_response", t("glucose:errors.invalidEntryResponse"), {
          status: response.status, cause: parsed.error
        });
      }
      return parsed.data;
    },
    async updateEntry(entryId, request, options = {}) {
      const validatedRequest = glucoseEntryCreateRequestSchema.parse(request);
      const { response, payload } = await requestJson(`${ENTRIES_PATH}/${encodeURIComponent(entryId)}`, "PATCH", validatedRequest, options.signal);
      const parsed = glucoseEntryResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new GlucoseApiError("invalid_response", t("glucose:errors.invalidEntryResponse"), {
          status: response.status, cause: parsed.error
        });
      }
      return parsed.data;
    },
    async deleteEntry(entryId, options = {}) {
      await requestJson(`${ENTRIES_PATH}/${encodeURIComponent(entryId)}`, "DELETE", undefined, options.signal);
    },
    async listTags(options = {}) {
      const { payload } = await requestJson(`${TAGS_PATH}?limit=100`, "GET", undefined, options.signal);
      const parsed = glucoseTagPageSchema.safeParse(payload);
      if (!parsed.success || parsed.data.next_cursor !== null) {
        throw new GlucoseApiError("invalid_response", t("glucose:errors.invalidTagsResponse"), {
          cause: parsed.success ? undefined : parsed.error
        });
      }
      return parsed.data.items;
    },
    async createTag(name, options = {}) {
      const { response, payload } = await requestJson(TAGS_PATH, "POST", { name }, options.signal);
      const parsed = glucoseTagResponseSchema.safeParse(payload);
      if (!parsed.success || parsed.data.archived_at !== null) {
        throw new GlucoseApiError("invalid_response", t("glucose:errors.invalidTagResponse"), {
          status: response.status, cause: parsed.success ? undefined : parsed.error
        });
      }
      return parsed.data;
    }
  };
}

async function readJson(response: Response): Promise<unknown> {
  try { return await response.json(); }
  catch (error) { if (isAbortError(error)) throw error; return undefined; }
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}
