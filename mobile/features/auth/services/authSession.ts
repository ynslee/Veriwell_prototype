import { createAuthApi, type AuthApiOptions } from "../api/authApi";
import { createRefreshTokenStore, type RefreshTokenStore } from "../api/refreshTokenStore";
import { AuthApiError } from "../types";
import type { AccountProfile, RegistrationRequest, SignInRequest } from "../schemas/authApi";

export interface AuthSessionOptions extends AuthApiOptions {
  tokenStore?: RefreshTokenStore;
}

export function createAuthSession({ tokenStore = createRefreshTokenStore(), ...apiOptions }: AuthSessionOptions) {
  const api = createAuthApi(apiOptions);
  let accessToken: string | null = null;
  let refreshInFlight: Promise<string | null> | null = null;

  async function signIn(input: SignInRequest): Promise<AccountProfile> {
    const pair = await api.signIn(input);
    await tokenStore.set(pair.refresh);
    accessToken = pair.access;
    return api.getProfile(pair.access);
  }

  async function refreshAccessToken(): Promise<string | null> {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      const refresh = await tokenStore.get();
      if (!refresh) {
        accessToken = null;
        return null;
      }
      try {
        const pair = await api.refresh(refresh);
        await tokenStore.set(pair.refresh);
        accessToken = pair.access;
        return accessToken;
      } catch (cause) {
        if (cause instanceof AuthApiError && (cause.status === 400 || cause.status === 401)) {
          accessToken = null;
          await tokenStore.clear();
          return null;
        }
        throw cause;
      }
    })().finally(() => { refreshInFlight = null; });
    return refreshInFlight;
  }

  return {
    async restore(): Promise<AccountProfile | null> {
      const token = await refreshAccessToken();
      if (!token) return null;
      try {
        return await api.getProfile(token);
      } catch (cause) {
        if (cause instanceof AuthApiError && cause.status === 401) {
          accessToken = null;
          await tokenStore.clear();
          return null;
        }
        throw cause;
      }
    },
    async registerAndSignIn(input: RegistrationRequest): Promise<AccountProfile> {
      await api.register(input);
      return signIn({ email: input.email, password: input.password });
    },
    signIn,
    async signOut(): Promise<void> {
      const refresh = await tokenStore.get();
      try {
        if (refresh && accessToken) await api.signOut(refresh, accessToken);
      } finally {
        accessToken = null;
        await tokenStore.clear();
      }
    },
    getAccessToken: async () => accessToken,
    refreshAccessToken
  };
}
