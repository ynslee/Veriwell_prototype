import { t } from "i18next";
import {
  accountProfileSchema, registrationRequestSchema, signInRequestSchema, tokenPairSchema,
  type AccountProfile, type RegistrationRequest, type SignInRequest, type TokenPair
} from "../schemas/authApi";
import { AuthApiError } from "../types";
import { tracedFetch, type TelemetryContext } from "../../../src/telemetry";

const DEFAULT_TIMEOUT_MS = 15_000;
export type AuthFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface AuthApi {
  register: (input: RegistrationRequest) => Promise<AccountProfile>;
  signIn: (input: SignInRequest, context?: TelemetryContext) => Promise<TokenPair>;
  refresh: (refresh: string) => Promise<TokenPair>;
  getProfile: (access: string, context?: TelemetryContext) => Promise<AccountProfile>;
  signOut: (refresh: string, access: string) => Promise<void>;
}

export interface AuthApiOptions {
  baseUrl: string;
  fetchImpl?: AuthFetch;
  timeoutMs?: number;
}

export function createAuthApi({ baseUrl, fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS }: AuthApiOptions): AuthApi {
  async function request(path: string, body?: unknown, token?: string, method: "GET" | "POST" = "POST", context?: TelemetryContext): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await tracedFetch(fetchImpl, new URL(path, baseUrl).toString(), {
        method,
        headers: {
          Accept: "application/json",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: controller.signal
      }, context);
      const payload: unknown = response.status === 204 ? undefined : await response.json().catch(() => undefined);
      if (!response.ok) {
        throw new AuthApiError(response.status, getErrorMessage(payload), collectFieldErrors(payload));
      }
      return payload;
    } catch (error) {
      if (error instanceof AuthApiError) throw error;
      throw new AuthApiError(undefined, error instanceof Error && error.name === "AbortError"
        ? t("auth:errors.requestTimeout") : t("auth:errors.networkFailure"));
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    async register(input) {
      const validated = registrationRequestSchema.parse(input);
      return accountProfileSchema.parse(await request("/api/v1/auth/register/", validated));
    },
    async signIn(input, context) {
      const validated = signInRequestSchema.parse(input);
      return tokenPairSchema.parse(await request("/api/v1/auth/token/", validated, undefined, "POST", context));
    },
    async refresh(refresh) {
      return tokenPairSchema.parse(await request("/api/v1/auth/token/refresh/", { refresh }));
    },
    async getProfile(access, context) {
      return accountProfileSchema.parse(await request("/api/v1/me/", undefined, access, "GET", context));
    },
    async signOut(refresh, access) {
      await request("/api/v1/auth/logout/", { refresh }, access);
    }
  };
}

function getErrorMessage(payload: unknown): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;
    const nonFieldErrors = record.non_field_errors;
    if (Array.isArray(nonFieldErrors) && typeof nonFieldErrors[0] === "string") return nonFieldErrors[0];
  }
  return t("auth:errors.responseFailure");
}

function collectFieldErrors(payload: unknown): Record<string, string[]> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return {};
  const errors: Record<string, string[]> = {};
  for (const [field, value] of Object.entries(payload)) {
    if (Array.isArray(value) && value.every((item) => typeof item === "string")) errors[field] = value;
  }
  return errors;
}
