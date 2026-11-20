import { t } from "i18next";
import { mockUser } from "../../../fixtures/user";
import { appConfig } from "../../../constants/appConfig";
import { createMockAuthSession } from "../api/mockAuthSession";
import { createAuthApi, type AuthApiOptions } from "../api/authApi";
import { createRefreshTokenStore, type RefreshTokenStore } from "../api/refreshTokenStore";
import { AuthApiError } from "../types";
import type { AccountProfile, RegistrationRequest, SignInRequest } from "../schemas/authApi";
import { withSpan } from "../../../src/telemetry";

export interface AuthSessionOptions extends AuthApiOptions {
  tokenStore?: RefreshTokenStore;
}

export function createAuthSession({ tokenStore = createRefreshTokenStore(), ...apiOptions }: AuthSessionOptions) {
  const api = createAuthApi(apiOptions);
  let accessToken: string | null = null;
  let refreshInFlight: Promise<string | null> | null = null;
  let revision = 0;
  let storageQueue: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();
  function store(operation: () => Promise<void>): Promise<void> {
    const pending = storageQueue.then(operation);
    storageQueue = pending.catch(() => undefined);
    return pending;
  }
  function invalidate() {
    revision++;
    accessToken = null;
    refreshInFlight = null;
    listeners.forEach(listener => listener());
  }

  async function signIn(input: SignInRequest): Promise<AccountProfile> {
    return withSpan("auth.sign_in", async context => {
      const attempt = ++revision;
      refreshInFlight = null;
      const pair = await api.signIn(input, context);
      const profile = await api.getProfile(pair.access, context);
      if (attempt !== revision) throw new Error(t("auth:errors.signInCancelled"));
      await store(async () => { if (attempt === revision) await tokenStore.set(pair.refresh); });
      if (attempt !== revision) throw new Error(t("auth:errors.signInCancelled"));
      accessToken = pair.access;
      return profile;
    });
  }

  async function refreshAccessToken(): Promise<string | null> {
    if (refreshInFlight) return refreshInFlight;
    const attempt = revision;
    refreshInFlight = (async () => {
      await storageQueue;
      const refresh = await tokenStore.get();
      if (attempt !== revision) return null;
      if (!refresh) {
        invalidate();
        return null;
      }
      try {
        const pair = await api.refresh(refresh);
        if (attempt !== revision) return null;
        await store(async () => { if (attempt === revision) await tokenStore.set(pair.refresh); });
        if (attempt !== revision) return null;
        accessToken = pair.access;
        return accessToken;
      } catch (cause) {
        if (attempt !== revision) return null;
        if (cause instanceof AuthApiError && (cause.status === 400 || cause.status === 401)) {
          invalidate();
          await store(() => tokenStore.clear());
          return null;
        }
        throw cause;
      }
    })().finally(() => { if (attempt === revision) refreshInFlight = null; });
    return refreshInFlight;
  }

  return {
    subscribeInvalidation(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    async restore(): Promise<AccountProfile | null> {
      const token = await refreshAccessToken();
      if (!token) return null;
      const attempt = revision;
      try {
        const profile = await api.getProfile(token);
        return attempt === revision ? profile : null;
      } catch (cause) {
        if (attempt !== revision) return null;
        if (cause instanceof AuthApiError && cause.status === 401) {
          invalidate();
          await store(() => tokenStore.clear());
          return null;
        }
        throw cause;
      }
    },
    async registerAndSignIn(input: RegistrationRequest): Promise<AccountProfile> {
      const attempt = ++revision;
      refreshInFlight = null;
      await api.register(input);
      if (attempt !== revision) throw new Error(t("auth:errors.registrationCancelled"));
      return signIn({ email: input.email, password: input.password });
    },
    signIn,
    async signOut(): Promise<void> {
      const token = accessToken;
      invalidate();
      // Capture and clear credentials before attempting remote revocation.
      let refresh: string | null = null;
      await store(async () => { refresh = await tokenStore.get(); await tokenStore.clear(); });
      if (refresh && token) await api.signOut(refresh, token);
    },
    getAccessToken: async () => accessToken,
    refreshAccessToken
  };
}

/** Select before constructing the real session, which initializes secure storage. */
export function getAppAuthSession() {
  if (appConfig.useMocks) return createMockAuthSession();
  return appConfig.apiBaseUrl ? createAuthSession({ baseUrl: appConfig.apiBaseUrl }) : null;
}

export const getInitialAuthProfile = (): AccountProfile | null => appConfig.useMocks ? { ...mockUser } : null;
