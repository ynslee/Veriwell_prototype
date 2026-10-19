import { useMemo } from "react";
import { createGlucoseBackend, type GlucoseRemoteBackend } from "../services/glucoseHistory";

/** App composition supplies account identity and credentials; HTTP stays below this hook. */
export function useGlucoseBackend(
  accountId: string | undefined,
  getAccessToken: () => Promise<string | null>,
  refreshAccessToken: () => Promise<string | null>
): GlucoseRemoteBackend | undefined {
  const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  return useMemo(() => {
    if (!baseUrl || !accountId) return undefined;
    return { accountId, service: createGlucoseBackend({ baseUrl, getAccessToken, refreshAccessToken }) };
  }, [accountId, baseUrl, getAccessToken, refreshAccessToken]);
}
