import { appConfig } from "../../../constants/appConfig";
import { useMemo } from "react";
import { createGlucoseBackend, type GlucoseRemoteBackend } from "../services/glucoseHistory";

/** App composition supplies account identity and credentials; HTTP stays below this hook. */
export function useGlucoseBackend(
  accountId: string | undefined,
  getAccessToken: () => Promise<string | null>,
  refreshAccessToken: () => Promise<string | null>
): GlucoseRemoteBackend | undefined {
  const baseUrl = appConfig.useMocks ? "https://mock.invalid" : appConfig.apiBaseUrl;
  return useMemo(() => {
    if (!baseUrl || !accountId) return undefined;
    return { accountId, service: createGlucoseBackend({ baseUrl, getAccessToken, refreshAccessToken }) };
  }, [accountId, baseUrl, getAccessToken, refreshAccessToken]);
}
