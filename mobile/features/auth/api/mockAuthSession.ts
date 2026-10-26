import { mockAccessToken, mockUser } from "../../../fixtures/user";

/** Auth remains a fixed identity; no storage or token refresh is performed. */
export function createMockAuthSession() {
  const profile = async () => ({ ...mockUser });
  return {
    subscribeInvalidation: () => () => undefined,
    restore: profile,
    signIn: profile,
    registerAndSignIn: profile,
    signOut: async () => undefined,
    getAccessToken: async () => mockAccessToken,
    refreshAccessToken: async () => mockAccessToken
  };
}
