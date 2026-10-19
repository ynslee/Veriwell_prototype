import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { createAuthSession } from "../services/authSession";
import type { AccountProfile, RegistrationRequest, SignInRequest } from "../schemas/authApi";

type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "demo";
interface AuthContextValue {
  status: AuthStatus;
  profile: AccountProfile | null;
  error: Error | null;
  clearError: () => void;
  registerAndSignIn: (input: RegistrationRequest) => Promise<void>;
  signIn: (input: SignInRequest) => Promise<void>;
  signOut: () => Promise<void>;
  getAccessToken: () => Promise<string | null>;
  refreshAccessToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

export function AuthProvider({ children }: PropsWithChildren) {
  const session = useMemo(() => baseUrl ? createAuthSession({ baseUrl }) : null, []);
  const [status, setStatus] = useState<AuthStatus>(session ? "loading" : "demo");
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    session.restore().then((restored) => {
      if (!active) return;
      setProfile(restored);
      setStatus(restored ? "authenticated" : "unauthenticated");
    }).catch((cause: unknown) => {
      if (active) { setError(cause instanceof Error ? cause : new Error("Could not restore session.")); setStatus("unauthenticated"); }
    });
    return () => { active = false; };
  }, [session]);

  const signIn = useCallback(async (input: SignInRequest) => {
    if (!session) throw new Error("Set EXPO_PUBLIC_API_BASE_URL to enable API sign-in.");
    setError(null);
    try { const result = await session.signIn(input); setProfile(result); setStatus("authenticated"); }
    catch (cause) { const next = cause instanceof Error ? cause : new Error("Sign-in failed."); setError(next); throw next; }
  }, [session]);

  const registerAndSignIn = useCallback(async (input: RegistrationRequest) => {
    if (!session) throw new Error("Set EXPO_PUBLIC_API_BASE_URL to enable registration.");
    setError(null);
    try { const result = await session.registerAndSignIn(input); setProfile(result); setStatus("authenticated"); }
    catch (cause) { const next = cause instanceof Error ? cause : new Error("Registration failed."); setError(next); throw next; }
  }, [session]);

  const signOut = useCallback(async () => {
    setError(null);
    try { await session?.signOut(); }
    catch (cause) { setError(cause instanceof Error ? cause : new Error("Could not complete sign-out.")); }
    finally { setProfile(null); setStatus(session ? "unauthenticated" : "demo"); }
  }, [session]);

  const value = useMemo<AuthContextValue>(() => ({
    status, profile, error, clearError: () => setError(null), registerAndSignIn, signIn, signOut,
    getAccessToken: session?.getAccessToken ?? (async () => null),
    refreshAccessToken: session?.refreshAccessToken ?? (async () => null)
  }), [status, profile, error, registerAndSignIn, signIn, signOut, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
