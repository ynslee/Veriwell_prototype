import "../src/i18n/react";
import { useCallback, useEffect, useState } from "react";
import * as SplashScreen from "expo-splash-screen";
import { initLanguage } from "../src/i18n/languageService";

// Run during module evaluation, before the first render can release the splash.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export function useLanguageBootstrap() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    let mounted = true;
    void initLanguage().then(() => {
      if (mounted) setReady(true);
    }).catch((failure: unknown) => {
      if (mounted) setError(failure);
      void SplashScreen.hideAsync().catch(() => undefined);
    });
    return () => { mounted = false; };
  }, []);
  const onReadyLayout = useCallback(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  if (error) throw error;
  return { ready, onReadyLayout };
}
