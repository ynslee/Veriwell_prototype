import type { RefreshTokenStore } from "./refreshTokenStore";

/** Browser credentials last only for this session instance; never persist them to localStorage. */
export function createRefreshTokenStore(): RefreshTokenStore {
  let refresh: string | null = null;
  return {
    get: async () => refresh,
    set: async (token) => { refresh = token; },
    clear: async () => { refresh = null; }
  };
}
