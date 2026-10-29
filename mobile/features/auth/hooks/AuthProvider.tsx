import { t } from "i18next";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import { getAppAuthSession, getInitialAuthProfile } from "../services/authSession";
import { appConfig } from "../../../constants/appConfig";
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

export function AuthProvider({ children }: PropsWithChildren) {
  const session = useMemo(() => getAppAuthSession(), []);
  const [status, setStatus] = useState<AuthStatus>(appConfig.useMocks ? "authenticated" : session ? "loading" : "demo");
  const [profile, setProfile] = useState<AccountProfile | null>(getInitialAuthProfile);
  const [error, setError] = useState<Error | null>(null);
  const revision = useRef(0);

  useEffect(() => session?.subscribeInvalidation(() => {
    revision.current++;
    setProfile(null);
    setStatus("unauthenticated");
  }), [session]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    const attempt = revision.current;
    session.restore().then((restored) => {
      if (!active || attempt !== revision.current) return;
      setProfile(restored);
      setStatus(restored ? "authenticated" : "unauthenticated");
    }).catch((cause: unknown) => {
      if (active && attempt === revision.current) { setError(cause instanceof Error ? cause : new Error(t("auth:errors.restoreFailed"))); setStatus("unauthenticated"); }
    });
    return () => { active = false; };
  }, [session]);

  const signIn = useCallback(async (input: SignInRequest) => {
    if (!session) throw new Error("Set EXPO_PUBLIC_API_BASE_URL to enable API sign-in.");
    setError(null);
    const attempt = ++revision.current;
    try { const result = await session.signIn(input); if (attempt === revision.current) { setProfile(result); setStatus("authenticated"); } }
    catch (cause) { const next = cause instanceof Error ? cause : new Error(t("auth:errors.signInFailed")); if (attempt === revision.current) setError(next); throw next; }
  }, [session]);

  const registerAndSignIn = useCallback(async (input: RegistrationRequest) => {
    if (!session) throw new Error("Set EXPO_PUBLIC_API_BASE_URL to enable registration.");
    setError(null);
    const attempt = ++revision.current;
    try { const result = await session.registerAndSignIn(input); if (attempt === revision.current) { setProfile(result); setStatus("authenticated"); } }
    catch (cause) { const next = cause instanceof Error ? cause : new Error(t("auth:errors.registrationFailed")); if (attempt === revision.current) setError(next); throw next; }
  }, [session]);

  const signOut = useCallback(async () => {
    setError(null);
    revision.current++;
    setProfile(getInitialAuthProfile());
    setStatus(appConfig.useMocks ? "authenticated" : session ? "unauthenticated" : "demo");
    try { await session?.signOut(); }
    catch (cause) { setError(cause instanceof Error ? cause : new Error(t("auth:errors.signOutFailed"))); }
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
